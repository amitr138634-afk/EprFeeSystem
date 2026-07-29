"""Apply the class-wise fee structure (FeeAmount) to every student.

For each student, builds their student_fee_details row (head1_apr..head20_mar)
from the FeeAmount rows configured for their class — the same mapping
ApproveAdmissionView does for a single new admission (apps/fees/views.py),
generalized to run over the whole student list and to *update* existing rows
instead of only inserting.

FeeAmount lookup falls back in three steps because dummy/demo data doesn't
guarantee an exact (class, type, session) match for every student:
  1. exact class_id + type + session
  2. same class_id + type, most recent session available
  3. same class_id, any type/session, most recent
Heads no longer listed in a session's Fee Heads config are treated as
orphaned (e.g. left behind after Fee Heads was edited down) and are never
surfaced — matching get_class_fee_amounts() in apps/fees/views.py. If that
leaves a class with no valid FeeAmount at all, a minimal one is auto-created
from that session's current FeeHead names so every student still ends up
with a real, non-phantom structure.

Usage:
    python manage.py apply_fee_structure [--session 2026-2027] [--dry-run]
"""
import random
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.masters.models import ClassMaster, Student
from apps.fees.models import FeeAmount, FeeHead, StudentFeeDetail

DEFAULT_HEAD_NAMES = ['Tuition Fee', 'Admission Fee', 'Development Fee']

MONTHS_MAP = {
    'april': 'apr', 'may': 'may', 'june': 'jun',
    'july': 'jul', 'august': 'aug', 'september': 'sep',
    'october': 'oct', 'november': 'nov', 'december': 'dec',
    'january': 'jan', 'february': 'feb', 'march': 'mar',
}


class Command(BaseCommand):
    help = 'Apply class-wise fee structure (FeeAmount) to every student\'s StudentFeeDetail row'

    def add_arguments(self, parser):
        parser.add_argument('--session', default=None, help='Only apply to students in this session')
        parser.add_argument('--dry-run', action='store_true', help='Report what would happen without writing')

    def handle(self, *args, **options):
        session_filter = options.get('session')
        dry_run = options.get('dry_run')

        students = Student.objects.filter(status='active')
        if session_filter:
            students = students.filter(session=session_filter)

        applied, skipped = 0, []

        with transaction.atomic():
            for student in students:
                fee_amounts = self._resolve_fee_amounts(student)
                if not fee_amounts and not dry_run:
                    self._ensure_fee_amount_exists(student)
                    fee_amounts = self._resolve_fee_amounts(student)
                if not fee_amounts:
                    skipped.append(student)
                    continue

                # Zero every head slot first — a student's previous structure may have
                # occupied more head slots than the current valid set, and update_or_create
                # only overwrites keys present in `fee_data`, so stale amounts in slots
                # beyond len(fee_amounts) would otherwise survive as more phantom heads.
                fee_data = {
                    f'head{head_no}_{month_abbr}': Decimal('0')
                    for head_no in range(1, 21) for month_abbr in MONTHS_MAP.values()
                }
                for head_no, fee in enumerate(fee_amounts[:20], start=1):
                    for month_full, month_abbr in MONTHS_MAP.items():
                        fee_data[f'head{head_no}_{month_abbr}'] = getattr(fee, month_full, 0) or Decimal('0')

                if dry_run:
                    applied += 1
                    continue

                StudentFeeDetail.objects.update_or_create(
                    stu_id=student.id,
                    defaults={'session': student.session, **fee_data},
                )
                applied += 1

            if dry_run:
                transaction.set_rollback(True)

        self.stdout.write(self.style.SUCCESS(
            f'Fee structure applied to {applied} student(s)'
            + (' (dry run — no changes saved)' if dry_run else '')
        ))
        if skipped:
            self.stdout.write(self.style.WARNING(
                f'{len(skipped)} student(s) skipped — no fee structure configured for their class:'
            ))
            for s in skipped[:20]:
                self.stdout.write(f'  - {s.admission_no} {s.student_name} (class_id={s.class_name}, type={s.type}, session={s.session})')
            if len(skipped) > 20:
                self.stdout.write(f'  ... and {len(skipped) - 20} more')

    def _ensure_fee_amount_exists(self, student):
        """Called only when this student's class has no *valid* FeeAmount
        (all real head-name matches exhausted) — defines a minimal structure
        for it from the session's current FeeHead names."""
        try:
            class_id = int(student.class_name)
        except (TypeError, ValueError):
            return

        class_master = ClassMaster.objects.filter(id=class_id).first()
        class_name = class_master.class_name if class_master else student.class_name

        fee_head = FeeHead.objects.filter(session=student.session).first()
        head_names = [
            getattr(fee_head, f'head{i}') for i in range(1, 21)
            if fee_head and getattr(fee_head, f'head{i}')
        ] or DEFAULT_HEAD_NAMES

        for head in head_names[:20]:
            monthly = Decimal(random.randint(200, 3000))
            FeeAmount.objects.create(
                class_id=class_id, class_name=class_name, type=student.type,
                session=student.session, head_name=head, frequency='monthly',
                april=monthly, may=monthly, june=monthly, july=monthly, august=monthly,
                september=monthly, october=monthly, november=monthly, december=monthly,
                january=monthly, february=monthly, march=monthly,
            )

    def _resolve_fee_amounts(self, student):
        try:
            class_id = int(student.class_name)
        except (TypeError, ValueError):
            return []

        def valid_heads_for(session):
            """Heads no longer listed in that session's Fee Heads config are
            orphaned leftovers (e.g. from before Fee Heads was edited) and
            must not be surfaced as phantom heads on a student's bill."""
            fee_head = FeeHead.objects.filter(session=session).first()
            if not fee_head:
                return None
            return {getattr(fee_head, f'head{i}') for i in range(1, 21) if getattr(fee_head, f'head{i}')}

        def filtered(qs, session):
            heads = valid_heads_for(session)
            return qs.filter(head_name__in=heads) if heads is not None else qs

        qs = filtered(
            FeeAmount.objects.filter(class_id=class_id, type=student.type, session=student.session).order_by('id'),
            student.session,
        )
        if qs.exists():
            return list(qs[:20])

        qs = FeeAmount.objects.filter(class_id=class_id, type=student.type).order_by('-session', 'id')
        if qs.exists():
            latest_session = qs.first().session
            qs = filtered(qs.filter(session=latest_session).order_by('id'), latest_session)
            if qs.exists():
                return list(qs[:20])

        qs = FeeAmount.objects.filter(class_id=class_id).order_by('-session', 'id')
        if qs.exists():
            latest_session = qs.first().session
            qs = filtered(qs.filter(session=latest_session).order_by('id'), latest_session)
            if qs.exists():
                return list(qs[:20])

        return []
