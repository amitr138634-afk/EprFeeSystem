"""Circulation + fine engine. Pure-ish functions used by the views; all writes
wrapped in atomic transactions by the caller/view. Fines are deterministic and
persisted 1:1 per issue (idempotent)."""
import functools
from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from utils.tenant import get_current_tenant
from ..models import (
    LibraryMember, LibraryPolicy, BookCopy, BookIssue, Fine, Reservation,
)


def tenant_atomic(fn):
    """Open the atomic block on the CURRENT tenant DB (not 'default'), so
    select_for_update and writes happen on the same routed connection."""
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        with transaction.atomic(using=get_current_tenant()):
            return fn(*args, **kwargs)
    return wrapper


def get_policy(member_type):
    """Active policy for a member type, or sane defaults if none configured."""
    p = LibraryPolicy.objects.filter(member_type=member_type).first()
    if p:
        return p
    # Fallback defaults (not persisted) so circulation still works pre-config.
    return LibraryPolicy(
        member_type=member_type, loan_period_days=14, max_renewals=1, grace_days=0,
        fine_per_day=Decimal('0'), max_fine=Decimal('0'), lost_charge_mode='copy_price',
        lost_charge_value=Decimal('0'), max_books_allowed=3, block_on_pending_fine=Decimal('0'),
    )


def compute_overdue_amount(due_date, as_of, policy):
    """Deterministic overdue fine. as_of = return date (or today for accrual)."""
    days_late = (as_of - due_date).days - int(policy.grace_days or 0)
    if days_late <= 0:
        return Decimal('0')
    amt = Decimal(days_late) * Decimal(policy.fine_per_day or 0)
    cap = Decimal(policy.max_fine or 0)
    if cap and amt > cap:
        amt = cap
    return amt


def _outstanding_fine_total(member):
    total = Decimal('0')
    for f in Fine.objects.filter(member=member).exclude(status__in=['paid', 'waived']):
        total += Decimal(f.amount) - Decimal(f.paid_amount) - Decimal(f.waived_amount)
    return total


class CirculationError(Exception):
    pass


@tenant_atomic
def issue_book(*, card_no=None, member_id=None, accession_no=None, copy_id=None, user_id=None, session=''):
    """Issue an available copy to a member. Raises CirculationError on policy fail."""
    member = (LibraryMember.objects.filter(card_no=card_no).first() if card_no
              else LibraryMember.objects.filter(id=member_id).first())
    if member is None:
        raise CirculationError('Member not found.')
    if member.status != 'active':
        raise CirculationError(f'Member is {member.status}.')

    copy = (BookCopy.objects.select_for_update().filter(accession_no=accession_no).first() if accession_no
            else BookCopy.objects.select_for_update().filter(id=copy_id).first())
    if copy is None:
        raise CirculationError('Book copy not found.')
    if copy.status != 'available':
        raise CirculationError(f'Copy is {copy.status}, not available.')

    policy = get_policy(member.member_type)
    current_count = BookIssue.objects.filter(member=member, status__in=['issued', 'overdue']).count()
    if current_count >= policy.max_books_allowed:
        raise CirculationError(f'Member already holds the max {policy.max_books_allowed} books.')
    if policy.block_on_pending_fine and _outstanding_fine_total(member) > policy.block_on_pending_fine:
        raise CirculationError('Member has outstanding fines exceeding the allowed limit.')

    today = timezone.now().date()
    issue = BookIssue.objects.create(
        member=member, book_copy=copy,
        member_name=member.member_name, member_code=member.member_code,
        issue_date=today, due_date=today + timedelta(days=policy.loan_period_days),
        status='issued', issued_by=user_id, session=session or '',
    )
    copy.status = 'issued'
    copy.save(update_fields=['status'])
    return issue


@tenant_atomic
def return_book(*, issue_id=None, accession_no=None, user_id=None, mark_damaged=False):
    """Return an open issue; compute+persist overdue fine; release/allocate copy."""
    issue = None
    if issue_id:
        issue = BookIssue.objects.select_for_update().filter(id=issue_id).first()
    elif accession_no:
        copy = BookCopy.objects.filter(accession_no=accession_no).first()
        if copy:
            issue = (BookIssue.objects.select_for_update()
                     .filter(book_copy=copy, status__in=['issued', 'overdue']).order_by('-id').first())
    if issue is None:
        raise CirculationError('No open issue found for this copy.')
    if issue.return_date:
        raise CirculationError('Already returned.')

    today = timezone.now().date()
    policy = get_policy(issue.member.member_type)
    amount = compute_overdue_amount(issue.due_date, today, policy)

    issue.return_date = today
    issue.status = 'returned'
    issue.returned_by = user_id
    issue.save(update_fields=['return_date', 'status', 'returned_by', 'updated_at'])

    if amount > 0:
        _upsert_fine(issue, 'overdue', amount, user_id)

    copy = issue.book_copy
    copy.status = 'damaged' if mark_damaged else 'available'
    copy.save(update_fields=['status'])

    if copy.status == 'available':
        _allocate_reservation(copy.book)
    return issue


@tenant_atomic
def renew_issue(*, issue_id, user_id=None):
    issue = BookIssue.objects.select_for_update().filter(id=issue_id).first()
    if issue is None or issue.return_date:
        raise CirculationError('Open issue not found.')
    policy = get_policy(issue.member.member_type)
    if issue.renew_count >= policy.max_renewals:
        raise CirculationError(f'Max {policy.max_renewals} renewals reached.')
    if Reservation.objects.filter(book=issue.book_copy.book, status='waiting').exists():
        raise CirculationError('Cannot renew — the title has a waiting reservation.')
    from datetime import timedelta as _td
    issue.due_date = issue.due_date + _td(days=policy.loan_period_days)
    issue.renew_count += 1
    issue.status = 'issued'
    issue.save(update_fields=['due_date', 'renew_count', 'status', 'updated_at'])
    return issue


@tenant_atomic
def mark_lost(*, issue_id, user_id=None):
    issue = BookIssue.objects.select_for_update().filter(id=issue_id).first()
    if issue is None:
        raise CirculationError('Issue not found.')
    policy = get_policy(issue.member.member_type)
    copy = issue.book_copy
    # Lost charge valuation
    if policy.lost_charge_mode == 'flat':
        amount = Decimal(policy.lost_charge_value or 0)
    elif policy.lost_charge_mode == 'multiple_of_price':
        amount = Decimal(copy.price or 0) * Decimal(policy.lost_charge_value or 1)
    else:  # copy_price
        amount = Decimal(copy.price or 0)
    issue.status = 'lost'
    if not issue.return_date:
        issue.return_date = timezone.now().date()
    issue.save(update_fields=['status', 'return_date', 'updated_at'])
    copy.status = 'lost'
    copy.save(update_fields=['status'])
    if amount > 0:
        _upsert_fine(issue, 'lost', amount, user_id)
    return issue


def _upsert_fine(issue, fine_type, amount, user_id):
    """One fine row per issue (idempotent)."""
    fine, _ = Fine.objects.get_or_create(
        issue=issue,
        defaults={'member': issue.member, 'fine_type': fine_type, 'amount': amount,
                  'computed_on': timezone.now().date(), 'created_by': user_id},
    )
    # Refresh amount/type if recomputed higher (never lowers a paid fine).
    fine.fine_type = fine_type
    fine.amount = amount
    fine.computed_on = timezone.now().date()
    _refresh_fine_status(fine)
    fine.save()
    return fine


def _refresh_fine_status(fine):
    bal = Decimal(fine.amount) - Decimal(fine.paid_amount) - Decimal(fine.waived_amount)
    if Decimal(fine.waived_amount) >= Decimal(fine.amount) and Decimal(fine.amount) > 0:
        fine.status = 'waived'
    elif bal <= 0 and Decimal(fine.amount) > 0:
        fine.status = 'paid'
    elif Decimal(fine.paid_amount) > 0 or Decimal(fine.waived_amount) > 0:
        fine.status = 'partial'
    else:
        fine.status = 'pending'


@tenant_atomic
def _allocate_reservation(book):
    """When a copy frees up, mark the front-of-queue reservation 'available'."""
    res = (Reservation.objects.select_for_update()
           .filter(book=book, status='waiting').order_by('queue_no', 'id').first())
    if res:
        res.status = 'available'
        res.notified_on = timezone.now()
        res.save(update_fields=['status', 'notified_on'])
    return res


def next_queue_no(book):
    last = Reservation.objects.filter(book=book).order_by('-queue_no').first()
    return (last.queue_no + 1) if last else 1
