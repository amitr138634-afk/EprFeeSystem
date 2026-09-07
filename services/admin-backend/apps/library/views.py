"""Library API — masters, catalog, members, policy, circulation, fines,
reservations, e-books, reports. Tenant-routed; writes gated by IsSchoolAdmin,
circulation desk actions by IsSchoolStaff."""
from datetime import date
from decimal import Decimal

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response

from utils.permissions import IsSchoolAdmin, IsSchoolStaff
from .models import (
    Author, Publisher, Category, Language, Rack,
    Book, BookCopy, LibraryMember, LibraryPolicy,
    BookIssue, Fine, FinePayment, Reservation, Ebook,
)
from .serializers import (
    AuthorSerializer, PublisherSerializer, CategorySerializer, LanguageSerializer, RackSerializer,
    BookSerializer, BookCopySerializer, LibraryMemberSerializer, LibraryPolicySerializer,
    BookIssueSerializer, FineSerializer, ReservationSerializer, EbookSerializer,
)
from .services import circulation as circ
from .services.members import resolve_member, MEMBER_TYPE_RESOLVERS


# ── Masters ──────────────────────────────────────────────────────────────────
class AuthorListCreateView(generics.ListCreateAPIView):
    serializer_class = AuthorSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Author.objects.all()


class AuthorDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AuthorSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Author.objects.all()


class PublisherListCreateView(generics.ListCreateAPIView):
    serializer_class = PublisherSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Publisher.objects.all()


class PublisherDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PublisherSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Publisher.objects.all()


class CategoryListCreateView(generics.ListCreateAPIView):
    serializer_class = CategorySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Category.objects.select_related('parent').all()


class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CategorySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Category.objects.all()


class LanguageListCreateView(generics.ListCreateAPIView):
    serializer_class = LanguageSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Language.objects.all()


class LanguageDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = LanguageSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Language.objects.all()


class RackListCreateView(generics.ListCreateAPIView):
    serializer_class = RackSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Rack.objects.all()


class RackDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = RackSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Rack.objects.all()


# ── Catalog ──────────────────────────────────────────────────────────────────
class BookListCreateView(generics.ListCreateAPIView):
    serializer_class = BookSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        qs = Book.objects.select_related('author', 'publisher', 'category', 'language')
        p = self.request.query_params
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(title__icontains=q) | Q(isbn__icontains=q) | Q(author__name__icontains=q))
        if p.get('category_id'):
            qs = qs.filter(category_id=p['category_id'])
        return qs


class BookDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Book.objects.all()


class BookCopyListCreateView(generics.ListCreateAPIView):
    serializer_class = BookCopySerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        qs = BookCopy.objects.select_related('book', 'rack')
        p = self.request.query_params
        if p.get('book_id'):
            qs = qs.filter(book_id=p['book_id'])
        if p.get('status'):
            qs = qs.filter(status=p['status'])
        if p.get('accession_no'):
            qs = qs.filter(accession_no=p['accession_no'])
        return qs


class BookCopyDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookCopySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = BookCopy.objects.all()


# ── Members ──────────────────────────────────────────────────────────────────
class MemberListCreateView(generics.ListCreateAPIView):
    serializer_class = LibraryMemberSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = LibraryMember.objects.all()
        p = self.request.query_params
        if p.get('status'):
            qs = qs.filter(status=p['status'])
        if p.get('member_type'):
            qs = qs.filter(member_type=p['member_type'])
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(member_name__icontains=q) | Q(card_no__icontains=q) | Q(member_code__icontains=q))
        return qs


class MemberDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = LibraryMemberSerializer
    permission_classes = [IsSchoolStaff]
    queryset = LibraryMember.objects.all()


class MemberSearchView(APIView):
    """Find students/staff to enroll as members (excludes those already enrolled)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        member_type = request.query_params.get('type', 'student')
        q = (request.query_params.get('q') or '').strip()
        if member_type not in MEMBER_TYPE_RESOLVERS:
            return Response({'detail': 'invalid type'}, status=400)
        existing = set(LibraryMember.objects.filter(member_type=member_type).values_list('member_id', flat=True))
        results = []
        if member_type == 'student':
            from apps.students.models import Student
            from apps.students.utils import resolve_student_class_section
            qs = Student.objects.all()
            if q:
                qs = qs.filter(Q(student_name__icontains=q) | Q(admission_no__icontains=q))
            for s in qs.order_by('student_name')[:25]:
                if s.id in existing:
                    continue
                class_name, _ = resolve_student_class_section(s)
                results.append({'member_id': s.id, 'name': s.student_name, 'code': s.admission_no,
                                'detail': f'{class_name or ""}'})
        else:
            from apps.staff.models import Staff
            qs = Staff.objects.all()
            if q:
                qs = qs.filter(Q(first_name__icontains=q) | Q(last_name__icontains=q) | Q(employee_id__icontains=q))
            for st in qs.order_by('first_name')[:25]:
                if st.id in existing:
                    continue
                results.append({'member_id': st.id, 'name': f'{st.first_name} {st.last_name}'.strip(),
                                'code': st.employee_id, 'detail': ''})
        return Response(results)


# ── Policy ───────────────────────────────────────────────────────────────────
class PolicyListCreateView(generics.ListCreateAPIView):
    serializer_class = LibraryPolicySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = LibraryPolicy.objects.all()


class PolicyDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = LibraryPolicySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = LibraryPolicy.objects.all()


# ── Circulation ──────────────────────────────────────────────────────────────
class IssueListView(generics.ListAPIView):
    """Current/issued list. ?status=issued|overdue|all, ?member_id, ?card_no."""
    serializer_class = BookIssueSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = BookIssue.objects.select_related('book_copy__book', 'member')
        p = self.request.query_params
        st = p.get('status', 'issued')
        today = timezone.now().date()
        if st == 'issued':
            qs = qs.filter(return_date__isnull=True)
        elif st == 'overdue':
            qs = qs.filter(return_date__isnull=True, due_date__lt=today)
        elif st == 'returned':
            qs = qs.filter(status='returned')
        if p.get('member_id'):
            qs = qs.filter(member_id=p['member_id'])
        if p.get('card_no'):
            qs = qs.filter(member__card_no=p['card_no'])
        return qs


class IssueBookView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        try:
            issue = circ.issue_book(
                card_no=request.data.get('card_no'),
                member_id=request.data.get('member_id'),
                accession_no=request.data.get('accession_no'),
                copy_id=request.data.get('copy_id'),
                user_id=request.user.id,
                session=request.data.get('session', ''),
            )
        except circ.CirculationError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(BookIssueSerializer(issue).data, status=status.HTTP_201_CREATED)


class ReturnBookView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        try:
            issue = circ.return_book(
                issue_id=request.data.get('issue_id'),
                accession_no=request.data.get('accession_no'),
                user_id=request.user.id,
                mark_damaged=bool(request.data.get('mark_damaged')),
            )
        except circ.CirculationError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(BookIssueSerializer(issue).data)


class RenewBookView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        try:
            issue = circ.renew_issue(issue_id=request.data.get('issue_id'), user_id=request.user.id)
        except circ.CirculationError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(BookIssueSerializer(issue).data)


class MarkLostView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        try:
            issue = circ.mark_lost(issue_id=request.data.get('issue_id'), user_id=request.user.id)
        except circ.CirculationError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(BookIssueSerializer(issue).data)


# ── Fines ────────────────────────────────────────────────────────────────────
class FineListView(generics.ListAPIView):
    serializer_class = FineSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = Fine.objects.select_related('member', 'issue__book_copy__book').prefetch_related('payments')
        p = self.request.query_params
        if p.get('status'):
            qs = qs.filter(status=p['status'])
        elif p.get('outstanding'):
            qs = qs.exclude(status__in=['paid', 'waived'])
        if p.get('member_id'):
            qs = qs.filter(member_id=p['member_id'])
        return qs.order_by('-created_at')


class FinePayView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request, pk):
        fine = Fine.objects.filter(pk=pk).first()
        if fine is None:
            return Response({'detail': 'Fine not found.'}, status=404)
        amount = Decimal(str(request.data.get('amount', 0)))
        if amount <= 0:
            return Response({'detail': 'amount must be > 0'}, status=400)
        FinePayment.objects.create(
            fine=fine, amount=amount, mode=request.data.get('mode', 'cash'),
            receipt_no=request.data.get('receipt_no', ''), collected_by=request.user.id,
            paid_on=timezone.now().date(),
        )
        fine.paid_amount = Decimal(fine.paid_amount) + amount
        circ._refresh_fine_status(fine)
        fine.save()
        return Response(FineSerializer(fine).data)


class FineWaiveView(APIView):
    permission_classes = [IsSchoolAdmin]

    def post(self, request, pk):
        fine = Fine.objects.filter(pk=pk).first()
        if fine is None:
            return Response({'detail': 'Fine not found.'}, status=404)
        waive = Decimal(str(request.data.get('amount', 0))) or (Decimal(fine.amount) - Decimal(fine.paid_amount))
        fine.waived_amount = Decimal(fine.waived_amount) + waive
        circ._refresh_fine_status(fine)
        fine.save()
        return Response(FineSerializer(fine).data)


# ── Reservations ─────────────────────────────────────────────────────────────
class ReservationListCreateView(generics.ListCreateAPIView):
    serializer_class = ReservationSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = Reservation.objects.select_related('member', 'book')
        p = self.request.query_params
        if p.get('status'):
            qs = qs.filter(status=p['status'])
        if p.get('book_id'):
            qs = qs.filter(book_id=p['book_id'])
        return qs

    def perform_create(self, serializer):
        book = serializer.validated_data['book']
        serializer.save(queue_no=circ.next_queue_no(book), status='waiting')


class ReservationDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ReservationSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Reservation.objects.all()


# ── E-Books ──────────────────────────────────────────────────────────────────
class EbookListCreateView(generics.ListCreateAPIView):
    serializer_class = EbookSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Ebook.objects.select_related('category').all()

    def get_permissions(self):
        return [IsSchoolAdmin()] if self.request.method == 'POST' else [IsSchoolStaff()]

    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user.id)


class EbookDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = EbookSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Ebook.objects.all()


# ── Reports ──────────────────────────────────────────────────────────────────
class ReportView(APIView):
    """One endpoint, ?type=issued|overdue|lost|popular|member_history."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        rtype = request.query_params.get('type', 'issued')
        today = timezone.now().date()

        if rtype == 'issued':
            qs = BookIssue.objects.select_related('book_copy__book', 'member').filter(return_date__isnull=True)
            return Response(BookIssueSerializer(qs, many=True).data)

        if rtype == 'overdue':
            qs = (BookIssue.objects.select_related('book_copy__book', 'member')
                  .filter(return_date__isnull=True, due_date__lt=today))
            return Response(BookIssueSerializer(qs, many=True).data)

        if rtype == 'lost':
            qs = BookCopy.objects.select_related('book').filter(status='lost')
            return Response(BookCopySerializer(qs, many=True).data)

        if rtype == 'popular':
            start = request.query_params.get('from')
            issues = BookIssue.objects.all()
            if start:
                issues = issues.filter(issue_date__gte=start)
            rows = (issues.values('book_copy__book_id', 'book_copy__book__title')
                    .annotate(issue_count=Count('id')).order_by('-issue_count')[:20])
            return Response([
                {'book_id': r['book_copy__book_id'], 'title': r['book_copy__book__title'],
                 'issue_count': r['issue_count']} for r in rows
            ])

        if rtype == 'member_history':
            member_id = request.query_params.get('member_id')
            if not member_id:
                return Response({'detail': 'member_id required'}, status=400)
            issues = (BookIssue.objects.select_related('book_copy__book')
                      .filter(member_id=member_id).order_by('-issue_date'))
            return Response(BookIssueSerializer(issues, many=True).data)

        return Response({'detail': 'unknown report type'}, status=400)
