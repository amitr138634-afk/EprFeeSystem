from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Sum, Count, Q
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from .models import (
    FeeHead, FeeAmount, FeeStructure, DiscountHead, StudentFeeDiscount,
    FeeReceipt, FeeReceiptItem, AdditionalFee, DepositFee,
    BookSet, Book, BookSale, UniformItem, UniformSale, UniformSaleItem,
    AdmissionQuery, FeePaid, StudentFeeDetail, StudentFeeHeadMonthDiscount,
    DiscountCategory,
)
from .serializers import (
    FeeHeadSerializer, FeeAmountSerializer, FeeStructureSerializer, DiscountHeadSerializer,
    StudentFeeDiscountSerializer, FeeReceiptSerializer, FeeReceiptListSerializer,
    PayFeeSerializer, AdditionalFeeSerializer, DepositFeeSerializer,
    BookSetSerializer, BookSerializer, BookSaleSerializer,
    UniformItemSerializer, UniformSaleSerializer,
    AdmissionQuerySerializer, AdmissionQueryListSerializer, FeePaidSerializer,
    StudentFeeHeadMonthDiscountSerializer, DiscountCategorySerializer
)
from utils.permissions import IsSchoolAdmin, IsSchoolStaff
from utils.session import SessionScopedMixin, current_session_year, resolve_session_field
import uuid


def generate_receipt_no(prefix='R'):
    return f"{prefix}{timezone.now().strftime('%Y%m%d')}{str(uuid.uuid4().int)[:6]}"


class FeeHeadListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = FeeHeadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = FeeHead.objects.all().order_by('-created_at')


class FeeHeadDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = FeeHeadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = FeeHead.objects.all()


def next_session_string(session_year):
    """'2026-2027' -> '2027-2028'. Used by Promote Student to compute the
    upcoming session without requiring it to be picked manually."""
    if not session_year or '-' not in session_year:
        return None
    try:
        start, end = session_year.split('-')
        return f'{int(start) + 1}-{int(end) + 1}'
    except ValueError:
        return None


class PromoteFeeHeadsView(APIView):
    """Fee Heads tab of Promote Student — compares the current session's
    Fee Head definitions against the next session's, and clones them
    forward on demand."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        current_session = current_session_year()
        next_session = next_session_string(current_session)
        if not current_session or not next_session:
            return Response({'detail': 'No active session.'}, status=status.HTTP_400_BAD_REQUEST)

        def heads_for(session):
            row = FeeHead.objects.filter(session=session).order_by('-created_at').first()
            if not row:
                return []
            return [
                {'position': i, 'name': getattr(row, f'head{i}')}
                for i in range(1, 21) if getattr(row, f'head{i}')
            ]

        return Response({
            'current_session': current_session,
            'next_session': next_session,
            'current_heads': heads_for(current_session),
            'next_heads': heads_for(next_session),
        })

    def post(self, request):
        current_session = current_session_year()
        next_session = next_session_string(current_session)
        if not current_session or not next_session:
            return Response({'detail': 'No active session.'}, status=status.HTTP_400_BAD_REQUEST)

        source = FeeHead.objects.filter(session=current_session).order_by('-created_at').first()
        if not source:
            return Response({'detail': f'No fee heads defined for {current_session}.'}, status=status.HTTP_400_BAD_REQUEST)

        target = FeeHead.objects.filter(session=next_session).order_by('-created_at').first()
        if not target:
            target = FeeHead.objects.create(session=next_session)
        for i in range(1, 21):
            setattr(target, f'head{i}', getattr(source, f'head{i}'))
        target.save()

        return Response({'detail': f'Fee heads cloned from {current_session} to {next_session}.'})


class FeeAmountListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = FeeAmountSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = FeeAmount.objects.all().order_by('head_name')

    def get_queryset(self):
        qs = super().get_queryset()
        class_id = self.request.query_params.get('class_id')
        type_param = self.request.query_params.get('type')
        if class_id:
            qs = qs.filter(class_id=class_id)
        if type_param:
            qs = qs.filter(type=type_param)
        return qs

    def create(self, request, *args, **kwargs):
        # Bulk create for multiple fee heads
        data_list = request.data if isinstance(request.data, list) else [request.data]
        serializer = self.get_serializer(data=data_list, many=True)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class FeeAmountDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = FeeAmountSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = FeeAmount.objects.all()


class FeeAmountBulkUpdateView(APIView):
    permission_classes = [IsSchoolAdmin]
    
    def post(self, request):
        """Bulk update fee amounts for multiple heads"""
        updates = request.data.get('amounts', [])
        updated_count = 0
        
        for item in updates:
            fee_id = item.get('id')
            if fee_id:
                try:
                    fee_amount = FeeAmount.objects.get(id=fee_id)
                    for key, value in item.items():
                        if key != 'id' and hasattr(fee_amount, key):
                            setattr(fee_amount, key, value)
                    fee_amount.save()
                    updated_count += 1
                except FeeAmount.DoesNotExist:
                    pass
        
        return Response({
            'message': f'{updated_count} fee amounts updated successfully',
            'updated_count': updated_count
        })


class FeeStructureListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = FeeStructureSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = FeeStructure.objects.select_related('fee_head')

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get('class_id'):
            qs = qs.filter(class_id=params['class_id'])
        return qs


class DiscountHeadListCreateView(generics.ListCreateAPIView):
    serializer_class = DiscountHeadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DiscountHead.objects.filter(is_active=True)


class DiscountCategoryListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    """Configure Discount Heads — named categories (e.g. 'Staff Ward') with
    a per-fee-head percent/amount rule, used to bulk-apply a discount across
    a student's fee heads from the Apply Discount page."""
    serializer_class = DiscountCategorySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DiscountCategory.objects.all()


class DiscountCategoryDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DiscountCategorySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DiscountCategory.objects.all()


class DiscountCategoryPreviewView(APIView):
    """GET — given a category + student, compute (without saving) the
    per-head, per-month discount amounts that applying this category would
    write. The frontend shows these as editable rows; saving still goes
    through the existing StudentFeeHeadMonthDiscountView.post() so both
    manual entries and category-based ones land in the same store."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, pk):
        from apps.masters.models import Student

        student_id = request.query_params.get('student_id')
        if not student_id:
            return Response({'detail': 'student_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            category = DiscountCategory.objects.get(pk=pk)
        except DiscountCategory.DoesNotExist:
            return Response({'detail': 'Category not found'}, status=status.HTTP_404_NOT_FOUND)
        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        breakdown = get_student_monthly_breakdown(student)
        rows = []
        for head in breakdown['fee_structure']:
            head_no = head['head_number']
            if head_no < 1 or head_no > 20:
                continue  # Transport's sentinel head_number (-1) has no category rule slot
            disc_type = getattr(category, f'head{head_no}_type', None)
            disc_value = getattr(category, f'head{head_no}_value', None)
            if not disc_type or disc_value is None:
                continue
            for m in head['months']:
                if m['due'] <= 0:
                    continue
                if disc_type == 'percent':
                    amount = round(float(m['due']) * float(disc_value) / 100, 2)
                else:
                    amount = float(disc_value)
                amount = min(amount, float(m['due']))
                if amount <= 0:
                    continue
                rows.append({
                    'head_number': head_no, 'head_name': head['head_name'],
                    'month': m['month'], 'month_name': m['month_name'],
                    'due': m['due'], 'discount_amount': amount,
                })

        return Response({'category_name': category.name, 'rows': rows})


class StudentFeeDiscountView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = StudentFeeDiscountSerializer
    permission_classes = [IsSchoolStaff]
    queryset = StudentFeeDiscount.objects.select_related('discount_head', 'fee_head')

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.query_params.get('student_id'):
            qs = qs.filter(student_id=self.request.query_params['student_id'])
        return qs


class PayFeeView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        serializer = PayFeeSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        items_data = data.pop('items')

        total = sum(item.get('amount', 0) for item in items_data)
        discount = sum(item.get('discount', 0) for item in items_data)
        late_fine = data.get('late_fine', 0)
        net = total - discount + late_fine

        receipt = FeeReceipt.objects.create(
            receipt_no=generate_receipt_no(),
            student_id=data['student_id'],
            student_name=data['student_name'],
            class_name=data['class_name'],
            section_name=data['section_name'],
            admission_no=data['admission_no'],
            session_year=current_session_year() or data['session_year'],
            payment_date=data['payment_date'],
            payment_mode=data['payment_mode'],
            cheque_no=data.get('cheque_no', ''),
            cheque_date=data.get('cheque_date'),
            bank_name=data.get('bank_name', ''),
            transaction_id=data.get('transaction_id', ''),
            total_amount=total,
            discount_amount=discount,
            late_fine=late_fine,
            net_amount=net,
            remarks=data.get('remarks', ''),
            collected_by=request.user.id,
        )

        for item in items_data:
            FeeReceiptItem.objects.create(
                receipt=receipt,
                fee_head_id=item['fee_head_id'],
                amount=item.get('amount', 0),
                discount=item.get('discount', 0),
                net_amount=item.get('amount', 0) - item.get('discount', 0),
            )

        return Response(FeeReceiptSerializer(receipt).data, status=status.HTTP_201_CREATED)


class FeeReceiptListView(SessionScopedMixin, generics.ListAPIView):
    serializer_class = FeeReceiptListSerializer
    permission_classes = [IsSchoolStaff]
    queryset = FeeReceipt.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get('student_id'):
            qs = qs.filter(student_id=params['student_id'])
        if params.get('date'):
            qs = qs.filter(payment_date=params['date'])
        if params.get('from_date') and params.get('to_date'):
            qs = qs.filter(payment_date__range=[params['from_date'], params['to_date']])
        if params.get('class_name'):
            qs = qs.filter(class_name=params['class_name'])
        if params.get('payment_mode'):
            qs = qs.filter(payment_mode=params['payment_mode'])
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        return qs


class FeeReceiptDetailView(SessionScopedMixin, generics.RetrieveAPIView):
    serializer_class = FeeReceiptSerializer
    permission_classes = [IsSchoolStaff]
    queryset = FeeReceipt.objects.all()


class DailyCollectionReportView(APIView):
    """Fee Reports > Daily Collection — total fee collected (FeePaid
    ledger) for one specific date, with a payment-mode breakdown."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        params = request.query_params
        date = params.get('date') or str(timezone.now().date())
        session = params.get('session') or current_session_year()

        qs = FeePaid.objects.filter(date=date)
        if session:
            qs = qs.filter(session=session)

        total = qs.aggregate(total=Sum('amount'))['total'] or 0
        by_mode = qs.values('mode').annotate(count=Count('id'), amount=Sum('amount')).order_by('-amount')

        return Response({
            'date': date,
            'total_receipts': qs.count(),
            'total_amount': float(total),
            'by_payment_mode': [
                {'mode': m['mode'], 'count': m['count'], 'amount': float(m['amount'] or 0)}
                for m in by_mode
            ],
        })


class ClasswiseCollectionReportView(APIView):
    """Fee Management > Class-wise Collection Report — total fee collected
    (FeePaid REGULAR ledger) grouped by class, with an optional section
    filter. Class/section are resolved via ClassMaster/SectionMaster, same
    as every other report, so display names are always correct."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        if params.get('class_name'):
            students = students.filter(class_name=params['class_name'])
        if params.get('section'):
            students = students.filter(section=params['section'])

        student_ids = list(students.values_list('id', flat=True))
        qs = FeePaid.objects.filter(type='REGULAR', stu_id__in=student_ids)
        if session:
            qs = qs.filter(session=session)
        if params.get('from_date') and params.get('to_date'):
            qs = qs.filter(date__range=[params['from_date'], params['to_date']])

        paid_by_student = {}
        for row in qs.values('stu_id').annotate(total=Sum('amount'), count=Count('id')):
            paid_by_student[row['stu_id']] = {'amount': float(row['total'] or 0), 'count': row['count']}

        grouped = {}  # (class_name, section) -> {amount, count, students}
        for student in students:
            resolved_class, resolved_section = resolve_student_class_section(student)
            key = (resolved_class, resolved_section)
            entry = grouped.setdefault(key, {'amount': 0.0, 'receipt_count': 0, 'student_count': 0})
            paid = paid_by_student.get(student.id)
            entry['student_count'] += 1
            if paid:
                entry['amount'] += paid['amount']
                entry['receipt_count'] += paid['count']

        results = [
            {
                'class_name': cname, 'section': section,
                'student_count': v['student_count'],
                'receipt_count': v['receipt_count'],
                'total_amount': round(v['amount'], 2),
            }
            for (cname, section), v in grouped.items()
        ]
        results.sort(key=lambda r: (r['class_name'], r['section']))
        return Response(results)


class FeeDefaulterView(APIView):
    """Students who have NOT fully paid yet (balance > 0), filterable by
    class and fee head (same head-matching convention as Fee Summary)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        if params.get('class_name'):
            students = students.filter(class_name=params['class_name'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        head_name = (params.get('head_name') or '').strip().lower()

        results = []
        for student in students.order_by('student_name')[:500]:
            breakdown = get_student_monthly_breakdown(student)
            if not breakdown['fee_structure']:
                continue

            if head_name:
                head = next((h for h in breakdown['fee_structure'] if h['head_name'].strip().lower() == head_name), None)
                if not head:
                    continue
                due, discount, paid, balance = head['annual_total'], head['annual_discount'], head['paid'], head['balance']
            else:
                due, discount, paid, balance = (
                    breakdown['total_due'], breakdown['total_discount'],
                    breakdown['total_paid'], breakdown['total_balance'],
                )

            if balance <= 0:
                continue  # fully paid — not a defaulter

            resolved_class, resolved_section = resolve_student_class_section(student)
            results.append({
                'student_id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'father_mobile': student.father_mobile,
                'total_due': due,
                'total_discount': discount,
                'total_paid': paid,
                'total_balance': balance,
            })

        return Response(results)


class BookSetListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = BookSetSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = BookSet.objects.prefetch_related('books')


class BookListCreateView(generics.ListCreateAPIView):
    serializer_class = BookSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Book.objects.filter(is_active=True)


class BookSaleView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        data = request.data
        book_set = BookSet.objects.get(pk=data['book_set_id'])
        sale = BookSale.objects.create(
            student_id=data['student_id'],
            student_name=data['student_name'],
            book_set=book_set,
            sale_date=data.get('sale_date', str(timezone.now().date())),
            total_amount=book_set.total_amount,
            payment_mode=data.get('payment_mode', 'cash'),
            receipt_no=generate_receipt_no('BS'),
            collected_by=request.user.id,
        )
        return Response(BookSaleSerializer(sale).data, status=status.HTTP_201_CREATED)


class UniformItemListCreateView(generics.ListCreateAPIView):
    serializer_class = UniformItemSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = UniformItem.objects.filter(is_active=True)


class UniformSaleView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        data = request.data
        items_data = data.get('items', [])
        total = sum(i['quantity'] * i['unit_price'] for i in items_data)
        sale = UniformSale.objects.create(
            student_id=data['student_id'],
            student_name=data['student_name'],
            sale_date=data.get('sale_date', str(timezone.now().date())),
            total_amount=total,
            payment_mode=data.get('payment_mode', 'cash'),
            receipt_no=generate_receipt_no('US'),
            collected_by=request.user.id,
        )
        for item in items_data:
            UniformSaleItem.objects.create(
                sale=sale,
                uniform_item_id=item['uniform_item_id'],
                quantity=item['quantity'],
                unit_price=item['unit_price'],
                total_price=item['quantity'] * item['unit_price'],
            )
        return Response(UniformSaleSerializer(sale).data, status=status.HTTP_201_CREATED)


class DepositFeeListCreateView(generics.ListCreateAPIView):
    serializer_class = DepositFeeSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = DepositFee.objects.all()
        if self.request.query_params.get('student_id'):
            qs = qs.filter(student_id=self.request.query_params['student_id'])
        return qs


class AdditionalFeeListCreateView(generics.ListCreateAPIView):
    serializer_class = AdditionalFeeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = AdditionalFee.objects.filter(is_active=True)


class FeeStructureDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = FeeStructureSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = FeeStructure.objects.all()


class DiscountHeadDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DiscountHeadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DiscountHead.objects.all()


class CancelReceiptView(APIView):
    permission_classes = [IsSchoolAdmin]

    def post(self, request, pk):
        try:
            receipt = FeeReceipt.objects.get(pk=pk)
            if receipt.status == 'cancelled':
                return Response({'detail': 'Receipt already cancelled.'}, status=status.HTTP_400_BAD_REQUEST)
            receipt.status = 'cancelled'
            receipt.remarks = request.data.get('reason', 'Cancelled by admin')
            receipt.save()
            from utils.activity import log_activity
            log_activity(
                request, action='delete', module='Fee', sub_module='Receipt',
                description=f"Receipt #{receipt.receipt_no} cancelled. Reason: {receipt.remarks}",
                record_id=receipt.id, record_name=receipt.receipt_no or f'Receipt #{receipt.id}',
            )
            return Response(FeeReceiptSerializer(receipt).data)
        except FeeReceipt.DoesNotExist:
            return Response({'detail': 'Receipt not found.'}, status=status.HTTP_404_NOT_FOUND)


class MonthlyCollectionReportView(APIView):
    """Fee Management > Monthly Collection Report — total fee collected
    (FeePaid REGULAR ledger) per month (Apr..Mar), grouped by which month's
    fee the payment was for (FeePaid.month), not the payment date. Optional
    class/section filters restrict to students in that class/section."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        qs = FeePaid.objects.filter(type='REGULAR')
        if session:
            qs = qs.filter(session=session)

        if params.get('class_name') or params.get('section'):
            students = Student.objects.filter(status='active')
            if session:
                students = students.filter(session=session)
            if params.get('class_name'):
                students = students.filter(class_name=params['class_name'])
            if params.get('section'):
                students = students.filter(section=params['section'])
            qs = qs.filter(stu_id__in=list(students.values_list('id', flat=True)))

        month_totals = {m: 0.0 for m in MONTH_COLUMNS}
        month_counts = {m: 0 for m in MONTH_COLUMNS}
        for row in qs.filter(month__in=MONTH_COLUMNS).values('month').annotate(total=Sum('amount'), count=Count('id')):
            month_totals[row['month']] = float(row['total'] or 0)
            month_counts[row['month']] = row['count']

        months = [
            {
                'month': m, 'month_name': MONTH_NAME_MAP[m],
                'amount': round(month_totals[m], 2), 'count': month_counts[m],
            }
            for m in MONTH_COLUMNS
        ]

        return Response({
            'session': session,
            'months': months,
            'total_amount': round(sum(month_totals.values()), 2),
            'total_receipts': sum(month_counts.values()),
        })


class BookSetDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookSetSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = BookSet.objects.all()


class BookDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Book.objects.all()


class UniformItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = UniformItemSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = UniformItem.objects.all()


class DepositFeeDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DepositFeeSerializer
    permission_classes = [IsSchoolStaff]
    queryset = DepositFee.objects.all()


class AdditionalFeeDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AdditionalFeeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = AdditionalFee.objects.all()


class AdmissionQueryListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    permission_classes = [IsSchoolStaff]
    queryset = AdmissionQuery.objects.all()
    session_scope_create = False  # injected manually below alongside created_by

    def get_serializer_class(self):
        if self.request.method == 'GET':
            return AdmissionQueryListSerializer
        return AdmissionQuerySerializer

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params

        # Filters
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('adm_status'):
            qs = qs.filter(adm_status=params['adm_status'])
        if params.get('class_id'):
            qs = qs.filter(class_id=params['class_id'])
        if params.get('source'):
            qs = qs.filter(source_of_information=params['source'])
        if params.get('search'):
            search = params['search']
            qs = qs.filter(
                Q(student_name__icontains=search) |
                Q(father_name__icontains=search) |
                Q(father_mobile__icontains=search) |
                Q(mother_mobile__icontains=search)
            )
        
        return qs
    
    def perform_create(self, serializer):
        extra = {'created_by': self.request.user.id if hasattr(self.request.user, 'id') else None}
        session_year = current_session_year()
        field = resolve_session_field(serializer.Meta.model) if session_year else None
        if field:
            extra[field] = session_year
        query = serializer.save(**extra)

        # Send email notification to father's email
        if query.father_email:
            self.send_query_email(query)
    
    def send_query_email(self, query):
        """Send admission query confirmation email"""
        try:
            subject = f'Admission Query Received - {query.student_name}'
            message = f"""
Dear {query.father_name},

Thank you for your interest in our school for admission of your child {query.student_name}.

Query Details:
- Student Name: {query.student_name}
- Class: {query.class_name}
- Session: {query.session}
- Date of Birth: {query.date_of_birth}
- Query Date: {query.query_date.strftime('%d-%m-%Y')}

We have received your admission query. Our team will contact you shortly on your registered mobile number ({query.father_mobile}).

For any immediate assistance, please feel free to contact us.

Best Regards,
School Administration
            """
            
            print(f"Attempting to send email to: {query.father_email}")
            print(f"From: {settings.DEFAULT_FROM_EMAIL}")
            print(f"Subject: {subject}")

            send_mail(
                subject=subject,
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[query.father_email],
                fail_silently=False,  # Changed to False to see errors
            )

            print(f"Email sent successfully to {query.father_email}")

        except Exception as e:
            print(f"Email sending failed: {str(e)}")
            print(f"Error type: {type(e).__name__}")
            import traceback
            print(traceback.format_exc())


class AdmissionQueryDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AdmissionQuerySerializer
    permission_classes = [IsSchoolStaff]
    queryset = AdmissionQuery.objects.all()


class AdmissionQueryStatusUpdateView(APIView):
    permission_classes = [IsSchoolStaff]
    
    def patch(self, request, pk):
        try:
            query = AdmissionQuery.objects.get(pk=pk)
            new_status = request.data.get('adm_status')
            remarks = request.data.get('remarks', '')
            follow_up_date = request.data.get('follow_up_date')
            
            if new_status:
                query.adm_status = new_status
            if remarks:
                query.remarks = remarks
            if follow_up_date:
                query.follow_up_date = follow_up_date
                
            query.save()
            
            return Response(AdmissionQuerySerializer(query).data)
        except AdmissionQuery.DoesNotExist:
            return Response({'detail': 'Query not found.'}, status=status.HTTP_404_NOT_FOUND)


class PayRegistrationFeeView(APIView):
    permission_classes = [IsSchoolStaff]
    
    def post(self, request):
        try:
            query_id = request.data.get('admission_query_id')
            query = AdmissionQuery.objects.get(pk=query_id)

            # Check if already paid
            if FeePaid.objects.filter(stu_id=query.id, type='EXTRA').exists():
                return Response(
                    {'detail': 'Registration fee already paid for this enquiry.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Generate receipt number
            rec_no = f"REG{timezone.now().strftime('%Y%m%d')}{str(uuid.uuid4().int)[:6]}"

            # Create payment record. Registration fee is paid before the
            # student is approved/created, so stu_id holds the admission
            # query's id (not a real student id) and type is 'EXTRA'.
            payment = FeePaid.objects.create(
                stu_id=query.id,
                type='EXTRA',
                session=query.session,
                amount=request.data.get('amount', 100.00),
                mode=request.data.get('payment_mode'),
                date=request.data.get('payment_date'),
                trans_id=request.data.get('transaction_id', ''),
                rec_no=rec_no,
            )

            # Update admission query status to 'registered' after payment
            query.adm_status = 'registered'
            query.save()

            return Response(
                FeePaidSerializer(payment).data,
                status=status.HTTP_201_CREATED
            )
            
        except AdmissionQuery.DoesNotExist:
            return Response(
                {'detail': 'Admission query not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'detail': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class RegistrationReceiptView(APIView):
    permission_classes = [IsSchoolStaff]
    
    def get(self, request, pk):
        """Get registration receipt by admission query ID"""
        try:
            query = AdmissionQuery.objects.get(pk=pk)

            payment = FeePaid.objects.filter(stu_id=query.id, type='EXTRA').first()
            if payment is None:
                return Response(
                    {'detail': 'No payment record found for this enquiry.'},
                    status=status.HTTP_404_NOT_FOUND
                )

            receipt_data = {
                'receipt_no': payment.rec_no,
                'payment_date': payment.date,
                'student_name': query.student_name,
                'father_name': query.father_name,
                'class_name': query.class_name,
                'mobile': query.father_mobile,
                'session': query.session,
                'amount': payment.amount,
                'payment_mode': payment.mode,
                'transaction_id': payment.trans_id,
                'created_at': payment.created_at,
            }

            return Response(receipt_data)
            
        except AdmissionQuery.DoesNotExist:
            return Response(
                {'detail': 'Admission query not found.'},
                status=status.HTTP_404_NOT_FOUND
            )


class ApproveAdmissionView(APIView):
    permission_classes = [IsSchoolStaff]
    
    def post(self, request, pk):
        """Approve admission - creates student entry and fee details"""
        try:
            from apps.masters.models import Student
            from django.db import connections
            from utils.tenant import get_current_tenant
            
            query = AdmissionQuery.objects.get(pk=pk)
            
            # Check if registration fee is paid
            if not FeePaid.objects.filter(stu_id=query.id, type='EXTRA').exists():
                return Response(
                    {'detail': 'Registration fee must be paid before admission approval.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Check if already approved
            if query.adm_status == 'approved':
                return Response(
                    {'detail': 'This admission is already approved.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Fee structure must be defined for this class before admission can
            # proceed — otherwise there'd be nothing to bill the student for.
            fee_amounts = FeeAmount.objects.filter(
                class_id=query.class_id,
                type='new',
                session=query.session
            ).order_by('id')[:20]  # Max 20 heads

            if not fee_amounts:
                return Response(
                    {'detail': 'No fee structure defined for this class. Please define the fee structure before approving admission.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Generate admission number
            year = query.session.split('-')[0]
            last_student = Student.objects.filter(admission_no__startswith=f'STU{year}').order_by('-admission_no').first()
            if last_student:
                last_num = int(last_student.admission_no[-4:])
                new_num = last_num + 1
            else:
                new_num = 1
            admission_no = f'STU{year}{new_num:04d}'

            # Create student record
            student = Student.objects.create(
                admission_no=admission_no,
                student_name=query.student_name,
                father_name=query.father_name,
                mother_name=query.mother_name,
                date_of_birth=query.date_of_birth,
                gender=query.gender.upper()[0] if query.gender else 'M',
                father_mobile=query.father_mobile,
                mother_mobile=query.mother_mobile,
                father_email=query.father_email or '',
                mother_email=query.mother_email or '',
                class_name=query.class_id,
                section='1',  # SectionMaster id 1 = Section A; staff reassign the real section later
                type='new',   # New student
                session=query.session,
                admission_date=timezone.now().date(),
                status='active'
            )

            # Build dynamic column assignments for student_fee_details
            # Structure: head1_apr, head1_may, ..., head20_mar
            fee_data = {'stu_id': student.id, 'session': query.session}
            
            months_map = {
                'april': 'apr', 'may': 'may', 'june': 'jun', 
                'july': 'jul', 'august': 'aug', 'september': 'sep',
                'october': 'oct', 'november': 'nov', 'december': 'dec',
                'january': 'jan', 'february': 'feb', 'march': 'mar'
            }
            
            # Map each fee head to head1, head2, etc.
            for idx, fee in enumerate(fee_amounts, start=1):
                head_num = idx  # head1, head2, ...
                for month_full, month_abbr in months_map.items():
                    col_name = f'head{head_num}_{month_abbr}'
                    fee_data[col_name] = getattr(fee, month_full, 0)
            
            # Get the tenant database connection
            tenant_db = get_current_tenant()
            
            # Insert into student_fee_details using raw SQL with tenant connection
            columns = list(fee_data.keys())
            placeholders = ['%s'] * len(columns)
            values = [fee_data[col] for col in columns]
            
            insert_sql = f"""
                INSERT INTO student_fee_details ({', '.join(columns)})
                VALUES ({', '.join(placeholders)})
            """
            
            with connections[tenant_db].cursor() as cursor:
                cursor.execute(insert_sql, values)
            
            # Update admission query status
            query.adm_status = 'approved'
            query.status = 'admitted'
            query.save()
            
            return Response({
                'message': 'Admission approved successfully',
                'student_id': student.id,
                'admission_no': admission_no,
                'student_name': student.student_name,
                'fee_heads_assigned': len(fee_amounts)
            }, status=status.HTTP_200_OK)
            
        except AdmissionQuery.DoesNotExist:
            return Response(
                {'detail': 'Admission query not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            import traceback
            print(traceback.format_exc())
            return Response(
                {'detail': f'Error approving admission: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )


class UnapproveAdmissionView(APIView):
    permission_classes = [IsSchoolStaff]
    
    def post(self, request, pk):
        """Unapprove admission - revert to registered status"""
        try:
            query = AdmissionQuery.objects.get(pk=pk)
            
            remarks = request.data.get('remarks', '')
            if not remarks:
                return Response(
                    {'detail': 'Remarks are required for unapproving admission.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Update status
            query.adm_status = 'unapproved'
            query.status = 'rejected'
            query.remarks = remarks
            query.save()
            
            return Response({
                'message': 'Admission unapproved successfully',
                'query_id': query.id,
                'adm_status': query.adm_status
            }, status=status.HTTP_200_OK)
            
        except AdmissionQuery.DoesNotExist:
            return Response(
                {'detail': 'Admission query not found.'},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {'detail': f'Error unapproving admission: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )



class ChangeAdmissionNoView(APIView):
    """Change a student's admission number — looked up by their CURRENT
    admission no., validated that the NEW one isn't already taken by
    another student before saving."""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        from apps.masters.models import Student

        current_no = (request.data.get('current_admission_no') or '').strip()
        new_no = (request.data.get('new_admission_no') or '').strip()

        if not current_no or not new_no:
            return Response({'detail': 'Both current and new admission numbers are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            student = Student.objects.get(admission_no__iexact=current_no)
        except Student.DoesNotExist:
            return Response({'detail': f'No student found with admission no. "{current_no}".'}, status=status.HTTP_404_NOT_FOUND)

        if new_no.lower() == current_no.lower():
            return Response({'detail': 'New admission number must be different from the current one.'}, status=status.HTTP_400_BAD_REQUEST)

        if Student.objects.filter(admission_no__iexact=new_no).exclude(id=student.id).exists():
            return Response({'detail': f'Admission no. "{new_no}" is already assigned to another student.'}, status=status.HTTP_400_BAD_REQUEST)

        student.admission_no = new_no
        student.save(update_fields=['admission_no'])

        resolved_class, resolved_section = resolve_student_class_section(student)
        return Response({
            'detail': f'Admission no. changed from "{current_no}" to "{new_no}".',
            'student': {
                'id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
            },
        })


class StudentSearchView(APIView):
    """Search student by admission number"""
    permission_classes = [IsSchoolStaff]
    
    def get(self, request):
        from apps.masters.models import Student
        
        admission_no = request.query_params.get('admission_no', '').strip()
        
        if not admission_no:
            return Response(
                {'detail': 'Admission number is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            student = Student.objects.get(admission_no__iexact=admission_no)
            class_name, section_name = resolve_student_class_section(student)
            return Response({
                'id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'father_name': student.father_name,
                'class_name': class_name,
                'section': section_name,
                'session': student.session,
                'status': student.status
            })
        except Student.DoesNotExist:
            return Response(
                {'detail': 'Student not found with this admission number'},
                status=status.HTTP_404_NOT_FOUND
            )


class StudentsByClassView(APIView):
    """Get all students by class"""
    permission_classes = [IsSchoolStaff]
    
    def get(self, request):
        from apps.masters.models import Student
        
        class_name = request.query_params.get('class_name')
        session = request.query_params.get('session') or current_session_year()

        if not class_name:
            return Response(
                {'detail': 'class_name is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        students = Student.objects.filter(class_name=class_name, status='active')

        if session:
            students = students.filter(session=session)

        students = students.order_by('student_name')

        data = []
        for s in students:
            resolved_class, resolved_section = resolve_student_class_section(s)
            data.append({
                'id': s.id,
                'admission_no': s.admission_no,
                'student_name': s.student_name,
                'father_name': s.father_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'type': s.type,
                'session': s.session,
                'admission_date': s.admission_date,
                'father_mobile': s.father_mobile
            })

        return Response(data)


class ChangeSectionView(APIView):
    """Change Section utility — list students in a class+section, then
    bulk-move selected students to a different section (same class).

    Student.section stores either the SectionMaster id (newer students)
    or the literal section letter (older students). Both cases are handled
    via _section_filter_q / _resolve_section_value helpers."""
    permission_classes = [IsSchoolStaff]

    @staticmethod
    def _section_filter_q(section_name):
        """Q matching both SectionMaster-id-based and literal-name-based storage."""
        from apps.masters.models import SectionMaster
        sm = SectionMaster.objects.filter(section=section_name).first()
        q = Q(section=section_name)
        if sm:
            q |= Q(section=str(sm.id))
        return q

    @staticmethod
    def _class_filter_q(class_name):
        """Q matching both ClassMaster-id-based and literal-name-based storage."""
        from apps.masters.models import ClassMaster
        cm = ClassMaster.objects.filter(class_name=class_name).first()
        q = Q(class_name=class_name)
        if cm:
            q |= Q(class_name=str(cm.id))
        return q

    @staticmethod
    def _resolve_section_value(section_name):
        """Value to write into Student.section — prefer SectionMaster id."""
        from apps.masters.models import SectionMaster
        sm = SectionMaster.objects.filter(section=section_name).first()
        return str(sm.id) if sm else section_name

    def get(self, request):
        from apps.masters.models import Student

        class_name = request.query_params.get('class_name')
        section = request.query_params.get('section')
        if not class_name or not section:
            return Response({'detail': 'class_name and section are required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        students = Student.objects.filter(
            Q(status='active') & self._class_filter_q(class_name) & self._section_filter_q(section)
        )
        if session:
            students = students.filter(session=session)

        rows = []
        for s in students.order_by('student_name'):
            resolved_class, resolved_section = resolve_student_class_section(s)
            rows.append({
                'id': s.id,
                'admission_no': s.admission_no,
                'student_name': s.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'father_name': s.father_name,
            })
        return Response(rows)

    def post(self, request):
        from apps.masters.models import Student

        class_name = request.data.get('class_name')
        from_section = request.data.get('from_section')
        to_section = request.data.get('to_section')
        student_ids = request.data.get('student_ids')  # optional list

        if not class_name or not from_section or not to_section:
            return Response({'detail': 'class_name, from_section, and to_section are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if str(from_section) == str(to_section):
            return Response({'detail': 'to_section must be different from from_section.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        qs = Student.objects.filter(
            Q(status='active') & self._class_filter_q(class_name) & self._section_filter_q(from_section)
        )
        if session:
            qs = qs.filter(session=session)
        if student_ids:
            qs = qs.filter(id__in=student_ids)

        new_section_value = self._resolve_section_value(to_section)
        count = qs.update(section=new_section_value)
        return Response({'detail': f'{count} student(s) moved to section {to_section}.', 'count': count})


class PromoteStudentsView(APIView):
    """Students tab of Promote Student — list students in a source
    class(+section), then bulk-move ('clone') them into a target class via
    the Clone button. Updates Student.class_name in place; doesn't touch
    fee structure (handled separately, e.g. via Complete Detail's
    class-change flow, if that's needed for promoted students)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        class_name = request.query_params.get('class_name')
        if not class_name:
            return Response({'detail': 'class_name is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        students = Student.objects.filter(status='active', class_name=class_name)
        if session:
            students = students.filter(session=session)
        section = request.query_params.get('section')
        if section:
            students = students.filter(section=section)

        rows = []
        for s in students.order_by('student_name'):
            resolved_class, resolved_section = resolve_student_class_section(s)
            rows.append({
                'id': s.id,
                'admission_no': s.admission_no,
                'student_name': s.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
            })
        return Response(rows)

    def post(self, request):
        from apps.masters.models import Student

        class_name = request.data.get('class_name')
        target_class_name = request.data.get('target_class_name')
        section = request.data.get('section')
        target_section = request.data.get('target_section')

        if not class_name or not target_class_name:
            return Response({'detail': 'class_name and target_class_name are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if str(class_name) == str(target_class_name) and str(section or '') == str(target_section or ''):
            return Response({'detail': 'Target class/section must be different from the source.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        students = Student.objects.filter(status='active', class_name=class_name)
        if session:
            students = students.filter(session=session)
        if section:
            students = students.filter(section=section)

        update_fields = {'class_name': target_class_name}
        if target_section:
            update_fields['section'] = target_section
        count = students.update(**update_fields)
        return Response({'detail': f'{count} student(s) cloned to the new class/section.', 'count': count})


class StudentNameSearchView(APIView):
    """Live search by student name or admission no — powers the Search
    Student page's autocomplete. Returns up to 20 matches."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        q = request.query_params.get('q', '').strip()
        if not q:
            return Response([])

        session = request.query_params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        students = students.filter(
            Q(student_name__icontains=q) | Q(admission_no__icontains=q)
        ).order_by('student_name')[:20]

        request_scheme = request.build_absolute_uri('/')[:-1]
        results = []
        for s in students:
            resolved_class, resolved_section = resolve_student_class_section(s)
            results.append({
                'id': s.id,
                'admission_no': s.admission_no,
                'student_name': s.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'father_name': s.father_name,
                'mother_name': s.mother_name,
                'father_mobile': s.father_mobile,
                'mother_mobile': s.mother_mobile,
                'photo': (request_scheme + s.photo.url) if s.photo else None,
            })
        return Response(results)


class ClasswiseStrengthView(APIView):
    """Student count per class+section — strength only, no student list."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        session = request.query_params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)

        counts = {}  # (class_name, section) -> count
        for s in students:
            resolved_class, resolved_section = resolve_student_class_section(s)
            key = (resolved_class, resolved_section)
            counts[key] = counts.get(key, 0) + 1

        rows = sorted(
            [{'class_name': c, 'section': sec, 'strength': n} for (c, sec), n in counts.items()],
            key=lambda r: (r['class_name'], r['section'])
        )

        class_totals = {}
        for r in rows:
            class_totals[r['class_name']] = class_totals.get(r['class_name'], 0) + r['strength']

        return Response({
            'rows': rows,
            'total_strength': sum(r['strength'] for r in rows),
            'class_totals': [{'class_name': c, 'strength': n} for c, n in class_totals.items()],
        })


class StudentListReportView(APIView):
    """Filterable student list — by class, section, session, admission type."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        if params.get('class_name'):
            students = students.filter(class_name=params['class_name'])
        if params.get('section'):
            students = students.filter(section=params['section'])
        if params.get('type'):
            students = students.filter(type=params['type'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        request_scheme = request.build_absolute_uri('/')[:-1]
        results = []
        for s in students.order_by('student_name')[:1000]:
            resolved_class, resolved_section = resolve_student_class_section(s)
            results.append({
                'id': s.id,
                'admission_no': s.admission_no,
                'roll_no': s.roll_no,
                'student_name': s.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'session': s.session,
                'type': s.type,
                'father_name': s.father_name,
                'father_mobile': s.father_mobile,
                'photo': (request_scheme + s.photo.url) if s.photo else None,
            })
        return Response(results)


class StudentIdCardListView(APIView):
    """ID Card module — given class + section, return every active student
    with the full set of fields the ID card template needs (incl. transport
    route/stop/vehicle, if the student is assigned one)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student
        from apps.transport.models import StudentTransport

        params = request.query_params
        if not params.get('class_name'):
            return Response({'detail': 'class_name is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active', class_name=params['class_name'])
        if session:
            students = students.filter(session=session)
        if params.get('section'):
            students = students.filter(section=params['section'])

        students = list(students.order_by('roll_no', 'student_name')[:500])
        student_ids = [s.id for s in students]
        transport_map = {
            t.student_id: t for t in
            StudentTransport.objects.filter(student_id__in=student_ids, status='active').select_related('route', 'stop', 'route__vehicle')
        }

        request_scheme = request.build_absolute_uri('/')[:-1]
        results = []
        for s in students:
            resolved_class, resolved_section = resolve_student_class_section(s)
            t = transport_map.get(s.id)
            results.append({
                'id': s.id,
                'admission_no': s.admission_no,
                'roll_no': s.roll_no,
                'student_name': s.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'session': s.session,
                'date_of_birth': s.date_of_birth,
                'gender': s.gender,
                'blood_group': s.blood_group,
                'house': s.house,
                'father_name': s.father_name,
                'mother_name': s.mother_name,
                'father_mobile': s.father_mobile,
                'photo': (request_scheme + s.photo.url) if s.photo else None,
                'route_name': t.route.name if t else '',
                'stop_name': t.stop.name if t else '',
                'vehicle_no': t.route.vehicle.bus_no if (t and t.route.vehicle) else '',
            })
        return Response(results)


class DynamicStudentReportView(APIView):
    """Dynamic student report — caller chooses which fields to return and
    which class/section to filter on.  Also handles PATCH /<pk>/ to save
    inline edits made in the frontend table."""
    permission_classes = [IsSchoolStaff]

    ALLOWED_FIELDS = [
        'id', 'admission_no', 'roll_no', 'student_name',
        'father_name', 'mother_name',
        'date_of_birth', 'gender',
        'father_mobile', 'mother_mobile',
        'father_email', 'mother_email',
        'class_name', 'section', 'type', 'session',
        'admission_date', 'status', 'house', 'blood_group',
    ]
    # Fields that can be edited via PATCH
    EDITABLE_FIELDS = {
        'roll_no', 'student_name', 'father_name', 'mother_name',
        'date_of_birth', 'gender', 'father_mobile', 'mother_mobile',
        'father_email', 'mother_email', 'type',
        'admission_date', 'status', 'house', 'blood_group',
    }

    def get(self, request):
        from apps.masters.models import Student, ClassMaster, SectionMaster

        params        = request.query_params
        session       = params.get('session') or current_session_year()
        # Frontend sends ClassMaster.id / SectionMaster.id because Student
        # stores these as raw IDs, not display names.
        class_id      = params.get('class_name', '').strip()
        section_id    = params.get('section', '').strip()
        status_filter = params.get('status', 'active').strip()
        search        = params.get('search', '').strip()
        fields_param  = params.get('fields', '')

        requested = [f for f in fields_param.split(',') if f.strip() in self.ALLOWED_FIELDS]
        if not requested:
            requested = ['admission_no', 'student_name', 'class_name', 'section']
        if 'id' not in requested:
            requested = ['id'] + requested

        qs = Student.objects.filter(session=session)
        if class_id:
            qs = qs.filter(class_name=class_id)   # stored as ID string
        if section_id:
            qs = qs.filter(section=section_id)     # stored as ID string
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        data = list(qs.values(*requested).order_by('student_name')[:2000])

        # Resolve numeric class_name / section IDs → display names so the
        # frontend table shows "Class 7" instead of "7".
        if data:
            class_map   = {str(c.id): c.class_name for c in ClassMaster.objects.all()}
            section_map = {str(s.id): s.section    for s in SectionMaster.objects.all()}
            for row in data:
                if 'class_name' in row:
                    row['class_name'] = class_map.get(str(row['class_name']), row['class_name'])
                if 'section' in row:
                    row['section'] = section_map.get(str(row['section']), row['section'])

        return Response({
            'count': len(data),
            'fields': requested,
            'allowed_fields': self.ALLOWED_FIELDS,
            'editable_fields': list(self.EDITABLE_FIELDS),
            'results': data,
        })

    def patch(self, request, pk=None):
        from apps.masters.models import Student
        try:
            student = Student.objects.get(pk=pk)
        except Student.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        updates = {k: v for k, v in request.data.items() if k in self.EDITABLE_FIELDS}
        if not updates:
            return Response({'detail': 'No editable fields provided.'}, status=status.HTTP_400_BAD_REQUEST)
        for k, v in updates.items():
            setattr(student, k, v)
        student.save(update_fields=list(updates.keys()))
        return Response({'success': True, 'updated': updates})


MONTH_COLUMNS = ['apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'jan', 'feb', 'mar']
MONTH_NAMES = ['April', 'May', 'June', 'July', 'August', 'September',
               'October', 'November', 'December', 'January', 'February', 'March']
MONTH_NAME_MAP = dict(zip(MONTH_COLUMNS, MONTH_NAMES))
# StudentFeeDetail/FeeAmount columns use 3-letter abbreviations; FeeAmount's
# month fields are spelled out in full — this bridges the two.
MONTH_FULL_FIELD = {
    'apr': 'april', 'may': 'may', 'jun': 'june', 'jul': 'july',
    'aug': 'august', 'sep': 'september', 'oct': 'october', 'nov': 'november',
    'dec': 'december', 'jan': 'january', 'feb': 'february', 'mar': 'march',
}


def get_class_master_for_student(student):
    """Resolve a Student's ClassMaster row. `class_name` stores the
    ClassMaster id for students approved after the id-based refactor (see
    ApproveAdmissionView) — older rows still hold the class's display name,
    so fall back to a name match."""
    from apps.masters.models import ClassMaster

    class_master = None
    if str(student.class_name).isdigit():
        class_master = ClassMaster.objects.filter(
            id=student.class_name, session=student.session
        ).first()
    if class_master is None:
        class_master = ClassMaster.objects.filter(
            class_name=student.class_name, session=student.session
        ).first()
    return class_master


def get_section_master_for_student(student):
    """Resolve a Student's SectionMaster row. `section` stores the
    SectionMaster id directly (not a ClassSectionMaster id — that table only
    maps "which sections exist for a class", it doesn't identify a specific
    student's section). Older rows may hold the literal section letter
    instead, so fall back to a name match."""
    from apps.masters.models import SectionMaster

    section_master = None
    if str(student.section).isdigit():
        section_master = SectionMaster.objects.filter(id=student.section).first()
    if section_master is None:
        section_master = SectionMaster.objects.filter(section=student.section).first()
    return section_master


def resolve_student_class_section(student):
    """Display-ready (class_name, section_name) for a student, resolved via
    ClassMaster/SectionMaster — never the raw stored id/legacy text."""
    class_master = get_class_master_for_student(student)
    section_master = get_section_master_for_student(student)
    return (
        class_master.class_name if class_master else student.class_name,
        section_master.section if section_master else student.section,
    )


def get_class_fee_amounts(class_master, session):
    """Ordered FeeAmount rows for a class+session — this order IS the
    head_number convention used throughout (head_number = 1-based position
    in this list), matching how ApproveAdmissionView originally populated
    StudentFeeDetail."""
    if not class_master:
        return []
    return list(FeeAmount.objects.filter(
        class_id=class_master.id, session=session, type='new'
    ).order_by('id')[:20])


TRANSPORT_HEAD_NUMBER = -1  # sentinel head_number for the dedicated tp_{month} columns


def get_student_monthly_breakdown(student, months=None):
    """Per-head, per-month due/discount/paid/balance for a student.

    due      — from StudentFeeDetail.head{n}_{month} (Transport uses tp_{month})
    discount — from StudentFeeHeadMonthDiscount (permanent, head+month+student)
    paid     — sum of REGULAR FeePaid.head{n} (Transport uses transport_amount)
               for rows recorded against that month
    balance  — max(0, due - discount - paid)

    `months` optionally restricts the per-month rows to a subset (still
    returns annual totals across all 12 regardless, for the profile summary).

    Transport is appended as its own fee_structure entry (head_number=-1)
    only when the student actually has a transport due somewhere (i.e. Apply
    Transport has been used) — it doesn't depend on a class fee structure
    existing at all.
    """
    class_master = get_class_master_for_student(student)
    fee_amounts = get_class_fee_amounts(class_master, student.session)
    detail = StudentFeeDetail.objects.filter(stu_id=student.id, session=student.session).first()

    discount_map = {
        (d.head_number, d.month): float(d.discount_amount)
        for d in StudentFeeHeadMonthDiscount.objects.filter(stu_id=student.id, session=student.session)
    }

    paid_map = {}      # {(head_number, month): amount}
    tp_paid_map = {}   # {month: amount}
    for p in FeePaid.objects.filter(stu_id=student.id, session=student.session, type='REGULAR'):
        if not p.month:
            continue
        for i in range(1, len(fee_amounts) + 1):
            val = getattr(p, f'head{i}', None)
            if val:
                key = (i, p.month)
                paid_map[key] = paid_map.get(key, 0) + float(val)
        if p.transport_amount:
            tp_paid_map[p.month] = tp_paid_map.get(p.month, 0) + float(p.transport_amount)

    display_months = months or MONTH_COLUMNS

    fee_structure = []
    total_due = total_discount = total_paid = 0.0
    for idx, fa in enumerate(fee_amounts, start=1):
        month_rows = []
        annual_due = annual_discount = annual_paid = 0.0
        for m in MONTH_COLUMNS:
            due = float(getattr(detail, f'head{idx}_{m}', 0) or 0) if detail else 0.0
            discount = discount_map.get((idx, m), 0.0)
            paid = paid_map.get((idx, m), 0.0)
            balance = max(0.0, due - discount - paid)
            annual_due += due
            annual_discount += discount
            annual_paid += paid
            if m in display_months:
                month_rows.append({
                    'month': m, 'month_name': MONTH_NAME_MAP[m],
                    'due': due, 'discount': discount, 'paid': paid, 'balance': balance,
                })

        fee_structure.append({
            'head_number': idx,
            'head_name': fa.head_name,
            'months': month_rows,
            'annual_total': annual_due,
            'annual_discount': annual_discount,
            'paid': annual_paid,
            'balance': max(0.0, annual_due - annual_discount - annual_paid),
        })
        total_due += annual_due
        total_discount += annual_discount
        total_paid += annual_paid

    # Transport — dedicated tp_{month} columns, independent of fee_amounts.
    tp_month_rows = []
    tp_annual_due = tp_annual_discount = tp_annual_paid = 0.0
    for m in MONTH_COLUMNS:
        due = float(getattr(detail, f'tp_{m}', 0) or 0) if detail else 0.0
        discount = discount_map.get((TRANSPORT_HEAD_NUMBER, m), 0.0)
        paid = tp_paid_map.get(m, 0.0)
        balance = max(0.0, due - discount - paid)
        tp_annual_due += due
        tp_annual_discount += discount
        tp_annual_paid += paid
        if m in display_months:
            tp_month_rows.append({
                'month': m, 'month_name': MONTH_NAME_MAP[m],
                'due': due, 'discount': discount, 'paid': paid, 'balance': balance,
            })

    if tp_annual_due > 0:
        fee_structure.append({
            'head_number': TRANSPORT_HEAD_NUMBER,
            'head_name': 'Transport',
            'months': tp_month_rows,
            'annual_total': tp_annual_due,
            'annual_discount': tp_annual_discount,
            'paid': tp_annual_paid,
            'balance': max(0.0, tp_annual_due - tp_annual_discount - tp_annual_paid),
        })
        total_due += tp_annual_due
        total_discount += tp_annual_discount
        total_paid += tp_annual_paid

    return {
        'fee_structure': fee_structure,
        'total_due': total_due,
        'total_discount': total_discount,
        'total_paid': total_paid,
        'total_balance': max(0.0, total_due - total_discount - total_paid),
    }


class StudentProfileView(APIView):
    """Get complete student profile with the full yearly month-wise fee
    structure (due/discount/paid/balance per head per month) and transport
    status."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, student_id):
        from apps.masters.models import Student
        from apps.transport.models import StudentTransport

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response(
                {'detail': 'Student not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        request_scheme = request.build_absolute_uri('/')[:-1]
        resolved_class, resolved_section = resolve_student_class_section(student)
        profile = {
            'id': student.id,
            'admission_no': student.admission_no,
            'roll_no': student.roll_no,
            'photo': (request_scheme + student.photo.url) if student.photo else None,
            'student_name': student.student_name,
            'father_name': student.father_name,
            'mother_name': student.mother_name,
            'date_of_birth': student.date_of_birth,
            'gender': student.gender,
            'father_mobile': student.father_mobile,
            'mother_mobile': student.mother_mobile,
            'father_email': student.father_email,
            'mother_email': student.mother_email,
            'class_name': resolved_class,
            'section': resolved_section,
            'type': student.type,
            'session': student.session,
            'admission_date': student.admission_date,
            'status': student.status,
        }

        breakdown = get_student_monthly_breakdown(student)
        profile['fee_structure'] = breakdown['fee_structure']
        profile['has_fee_structure'] = len(breakdown['fee_structure']) > 0
        profile['total_due'] = breakdown['total_due']
        profile['total_discount'] = breakdown['total_discount']
        profile['total_paid'] = breakdown['total_paid']
        profile['total_balance'] = breakdown['total_balance']

        transport = StudentTransport.objects.filter(
            student_id=student.id, session_year=student.session, status='active'
        ).select_related('route', 'stop').first()
        profile['transport'] = None
        if transport:
            profile['transport'] = {
                'id': transport.id,
                'route_id': transport.route_id,
                'route_name': transport.route.name,
                'stop_id': transport.stop_id,
                'stop_name': transport.stop.name,
                'monthly_fee': float(transport.stop.monthly_fee),
                'start_date': transport.start_date,
            }

        payment_history = FeePaid.objects.filter(
            stu_id=student.id, session=student.session, type='REGULAR'
        ).order_by('-date', '-created_at')
        profile['payment_history'] = FeePaidSerializer(payment_history, many=True).data

        return Response(profile)


class PayStudentFeeView(APIView):
    """Pay fee heads for a student across a month range. Body:
    {
      from_month, to_month,                  # 3-letter abbrs, e.g. 'apr'..'mar'
      heads_by_month: {month: {head_no: amount}},
      discounts_by_month: {month: {head_no: discount_amount}},  # optional
      mode, date, remarks, trans_id
    }
    One FeePaid row is created per month that has a non-zero amount. Discount
    entries are upserted into StudentFeeHeadMonthDiscount (permanent — same
    store the standalone Apply Discount action uses). Both amount and
    discount are validated against the live balance server-side."""
    permission_classes = [IsSchoolStaff]

    def post(self, request, student_id):
        from apps.masters.models import Student

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        from_month = request.data.get('from_month')
        to_month = request.data.get('to_month')
        if from_month not in MONTH_COLUMNS or to_month not in MONTH_COLUMNS:
            return Response({'detail': 'Valid from_month and to_month are required.'}, status=status.HTTP_400_BAD_REQUEST)

        start_idx, end_idx = MONTH_COLUMNS.index(from_month), MONTH_COLUMNS.index(to_month)
        if start_idx > end_idx:
            return Response({'detail': 'from_month must come before to_month in the academic year (Apr-Mar).'}, status=status.HTTP_400_BAD_REQUEST)
        month_range = MONTH_COLUMNS[start_idx:end_idx + 1]

        breakdown = get_student_monthly_breakdown(student, months=month_range)
        if not breakdown['fee_structure']:
            return Response({'detail': 'No fee structure assigned to this student.'}, status=status.HTTP_400_BAD_REQUEST)

        balance_lookup = {}   # (head_no, month) -> balance
        due_lookup = {}       # (head_no, month) -> due (pre-discount), for the discount audit record
        head_name_by_number = {}
        for head in breakdown['fee_structure']:
            head_name_by_number[head['head_number']] = head['head_name']
            for m in head['months']:
                balance_lookup[(head['head_number'], m['month'])] = m['balance']
                due_lookup[(head['head_number'], m['month'])] = m['due']

        heads_by_month = request.data.get('heads_by_month') or {}
        discounts_by_month = request.data.get('discounts_by_month') or {}
        mode = request.data.get('mode')
        date = request.data.get('date')
        remarks = request.data.get('remarks', '')
        if not mode or not date:
            return Response({'detail': 'mode and date are required.'}, status=status.HTTP_400_BAD_REQUEST)

        errors = []
        per_month_heads = {}     # month -> {f'head{n}': amount}  (real heads only, excludes Transport)
        per_month_transport = {} # month -> amount
        per_month_discounts = {} # month -> {head_no: discount}
        total_amount = 0.0

        for month in month_range:
            head_amounts = heads_by_month.get(month) or {}
            head_discounts = discounts_by_month.get(month) or {}

            for head_str, raw_disc in head_discounts.items():
                try:
                    head_no = int(head_str)
                    disc = float(raw_disc)
                except (TypeError, ValueError):
                    errors.append(f'{month}/head{head_str}: invalid discount amount')
                    continue
                if disc <= 0:
                    continue
                balance = balance_lookup.get((head_no, month), 0)
                if disc > balance + 0.01:
                    name = head_name_by_number.get(head_no, f'head{head_no}')
                    errors.append(f"{name} ({MONTH_NAME_MAP[month]}): discount ₹{disc:.2f} exceeds due ₹{balance:.2f}")
                    continue
                per_month_discounts.setdefault(month, {})[head_no] = disc
                balance_lookup[(head_no, month)] = balance - disc  # net remaining for the amount check below

            month_total = 0.0
            for head_str, raw_amt in head_amounts.items():
                try:
                    head_no = int(head_str)
                    amt = float(raw_amt)
                except (TypeError, ValueError):
                    errors.append(f'{month}/head{head_str}: invalid amount')
                    continue
                if amt <= 0:
                    continue
                balance = balance_lookup.get((head_no, month), 0)
                if amt > balance + 0.01:
                    name = head_name_by_number.get(head_no, f'head{head_no}')
                    errors.append(f"{name} ({MONTH_NAME_MAP[month]}): amount ₹{amt:.2f} exceeds balance due ₹{balance:.2f}")
                    continue
                if head_no == TRANSPORT_HEAD_NUMBER:
                    per_month_transport[month] = per_month_transport.get(month, 0) + amt
                else:
                    per_month_heads.setdefault(month, {})[f'head{head_no}'] = amt
                month_total += amt
            total_amount += month_total

        if errors:
            return Response({'detail': 'Validation failed', 'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

        if total_amount <= 0 and not per_month_discounts:
            return Response({'detail': 'Enter at least one fee head amount or discount to save.'}, status=status.HTTP_400_BAD_REQUEST)

        # Persist discounts first (permanent records regardless of whether a payment is also made this time).
        for month, head_map in per_month_discounts.items():
            for head_no, disc in head_map.items():
                StudentFeeHeadMonthDiscount.objects.update_or_create(
                    stu_id=student.id, head_number=head_no, month=month, session=student.session,
                    defaults={
                        'discount_amount': disc, 'actual_amount': due_lookup.get((head_no, month), 0),
                        'created_by': request.user.id, 'remarks': remarks,
                    },
                )

        created_payments = []
        for month in sorted(set(per_month_heads) | set(per_month_transport), key=MONTH_COLUMNS.index):
            head_amounts = per_month_heads.get(month, {})
            transport_amt = per_month_transport.get(month, 0)
            month_amount = sum(head_amounts.values()) + transport_amt
            if month_amount <= 0:
                continue
            rec_no = f"FEE{timezone.now().strftime('%Y%m%d')}{str(uuid.uuid4().int)[:6]}"
            payment = FeePaid.objects.create(
                stu_id=student.id,
                type='REGULAR',
                session=student.session,
                month=month,
                amount=month_amount,
                transport_amount=transport_amt or None,
                mode=mode,
                date=date,
                trans_id=request.data.get('trans_id', ''),
                remarks=remarks,
                rec_no=rec_no,
                **head_amounts,
            )
            created_payments.append(payment)

        # ── activity log ────────────────────────────────────────────────
        from utils.activity import log_activity
        log_activity(
            request, action='payment', module='Fee', sub_module='Fee Payment',
            description=f"Collected ₹{total_amount:.2f} from {student.student_name} ({student.admission_no}) "
                        f"for {len(created_payments)} month(s) via {mode}",
            record_id=student.id, record_name=student.student_name,
        )

        return Response({
            'detail': f'{len(created_payments)} month(s) recorded, ₹{total_amount:.2f} collected.',
            'total_amount': total_amount,
            'payments': FeePaidSerializer(created_payments, many=True).data,
        }, status=status.HTTP_201_CREATED)


class StudentDetailUpdateView(APIView):
    """GET/PATCH the full Student record — backs the 'Complete Detail' form.
    Changing `class_name` requires `effective_month`: months before it keep
    the OLD class's structure untouched, and from that month through March
    the NEW class's FeeAmount values are written into StudentFeeDetail."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, student_id):
        from apps.masters.models import Student
        from apps.masters.serializers import StudentDetailSerializer
        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response(StudentDetailSerializer(student).data)

    def patch(self, request, student_id):
        from apps.masters.models import Student
        from apps.masters.serializers import StudentDetailSerializer

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        new_class_name = request.data.get('class_name')
        class_changed = new_class_name is not None and str(new_class_name) != str(student.class_name)
        effective_month = request.data.get('effective_month')

        if class_changed:
            if not effective_month:
                return Response(
                    {'detail': 'effective_month is required when changing class — months before it keep the old fee structure.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if effective_month not in MONTH_COLUMNS:
                return Response({'detail': 'Invalid effective_month.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = StudentDetailSerializer(student, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        applied_heads = 0
        if class_changed:
            applied_heads = self._apply_class_change_fee_split(student, effective_month)

        from utils.activity import log_activity
        changed_fields = list(request.data.keys())
        log_activity(
            request, action='update', module='Student', sub_module='Complete Detail',
            description=f"Updated student details for {student.student_name} ({student.admission_no}). "
                        f"Fields: {', '.join(changed_fields[:8])}{'…' if len(changed_fields) > 8 else ''}",
            record_id=student.id, record_name=student.student_name,
        )

        return Response({
            **StudentDetailSerializer(student).data,
            'class_changed': class_changed,
            'fee_heads_updated': applied_heads,
        })

    def _apply_class_change_fee_split(self, student, effective_month):
        class_master = get_class_master_for_student(student)
        fee_amounts = get_class_fee_amounts(class_master, student.session)
        if not fee_amounts:
            return 0

        detail, _ = StudentFeeDetail.objects.get_or_create(stu_id=student.id, session=student.session)
        start_idx = MONTH_COLUMNS.index(effective_month)
        months_to_update = MONTH_COLUMNS[start_idx:]

        for idx, fa in enumerate(fee_amounts, start=1):
            for m in months_to_update:
                new_amount = getattr(fa, MONTH_FULL_FIELD[m], 0)
                setattr(detail, f'head{idx}_{m}', new_amount)
        detail.save()
        return len(fee_amounts)


class StudentFeeHeadMonthDiscountView(generics.ListAPIView):
    """GET: list a student's per-head-per-month discounts.
    POST: upsert one or many {head_number, month, discount_amount, remarks}
    rows — used by the standalone Apply Discount action (the Pay Fee modal's
    discount fields write to this same store via PayStudentFeeView)."""
    serializer_class = StudentFeeHeadMonthDiscountSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = StudentFeeHeadMonthDiscount.objects.all()
        student_id = self.request.query_params.get('student_id')
        if student_id:
            qs = qs.filter(stu_id=student_id)
        return qs.order_by('head_number', 'month')

    def post(self, request):
        from apps.masters.models import Student

        student_id = request.data.get('student_id')
        rows = request.data.get('discounts', [])
        if not student_id or not rows:
            return Response({'detail': 'student_id and discounts are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        breakdown = get_student_monthly_breakdown(student)
        balance_lookup = {}
        due_lookup = {}
        head_name_by_number = {}
        for head in breakdown['fee_structure']:
            head_name_by_number[head['head_number']] = head['head_name']
            for m in head['months']:
                balance_lookup[(head['head_number'], m['month'])] = m['balance']
                due_lookup[(head['head_number'], m['month'])] = m['due']

        errors = []
        saved = []
        for row in rows:
            try:
                head_no = int(row.get('head_number'))
                month = row.get('month')
                disc = float(row.get('discount_amount'))
            except (TypeError, ValueError):
                errors.append(f'Invalid row: {row}')
                continue
            if month not in MONTH_COLUMNS:
                errors.append(f'Invalid month: {month}')
                continue
            balance = balance_lookup.get((head_no, month), 0)
            if disc > balance + 0.01:
                name = head_name_by_number.get(head_no, f'head{head_no}')
                errors.append(f"{name} ({MONTH_NAME_MAP[month]}): discount ₹{disc:.2f} exceeds fee amount due ₹{balance:.2f}")
                continue
            saved.append((head_no, month, disc, row.get('remarks', '')))

        if errors:
            return Response({'detail': 'Validation failed', 'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

        results = []
        for head_no, month, disc, remarks in saved:
            obj, _ = StudentFeeHeadMonthDiscount.objects.update_or_create(
                stu_id=student.id, head_number=head_no, month=month, session=student.session,
                defaults={
                    'discount_amount': disc, 'actual_amount': due_lookup.get((head_no, month), 0),
                    'remarks': remarks, 'created_by': request.user.id,
                },
            )
            results.append(obj)

        return Response(
            StudentFeeHeadMonthDiscountSerializer(results, many=True).data,
            status=status.HTTP_201_CREATED
        )


class StudentCertificateView(APIView):
    """Certificate Upload tab on the student profile.

    GET    -> every ACTIVE CertificateMaster entry, each annotated with the
              student's uploaded file (if any) — exactly as many upload
              slots as are defined in the master, no more.
    POST   multipart {certificate_id, file} -> upserts (re-upload replaces
              the existing file for that certificate type).
    DELETE ?certificate_id= -> removes the uploaded file for that type."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, student_id):
        from apps.masters.models import Student, CertificateMaster, StudentCertificate

        if not Student.objects.filter(id=student_id).exists():
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        request_scheme = request.build_absolute_uri('/')[:-1]
        uploaded = {
            c.certificate_id: c
            for c in StudentCertificate.objects.filter(stu_id=student_id)
        }

        rows = []
        for cert in CertificateMaster.objects.filter(status=True).order_by('certificate_name'):
            uploaded_cert = uploaded.get(cert.id)
            rows.append({
                'certificate_id': cert.id,
                'certificate_name': cert.certificate_name,
                'uploaded': bool(uploaded_cert),
                'file_url': (request_scheme + uploaded_cert.file.url) if uploaded_cert else None,
                'uploaded_at': uploaded_cert.uploaded_at if uploaded_cert else None,
            })

        return Response(rows)

    def post(self, request, student_id):
        from apps.masters.models import Student, CertificateMaster, StudentCertificate

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        certificate_id = request.data.get('certificate_id')
        file = request.data.get('file')
        if not certificate_id or not file:
            return Response({'detail': 'certificate_id and file are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            cert = CertificateMaster.objects.get(id=certificate_id, status=True)
        except CertificateMaster.DoesNotExist:
            return Response({'detail': 'Invalid or inactive certificate type.'}, status=status.HTTP_400_BAD_REQUEST)

        record, _ = StudentCertificate.objects.update_or_create(
            stu_id=student.id, certificate_id=cert.id,
            defaults={'certificate_name': cert.certificate_name, 'file': file, 'uploaded_by': request.user.id},
        )

        request_scheme = request.build_absolute_uri('/')[:-1]
        return Response({
            'detail': f'{cert.certificate_name} uploaded successfully.',
            'certificate_id': cert.id,
            'certificate_name': cert.certificate_name,
            'uploaded': True,
            'file_url': request_scheme + record.file.url,
            'uploaded_at': record.uploaded_at,
        }, status=status.HTTP_201_CREATED)

    def delete(self, request, student_id):
        from apps.masters.models import StudentCertificate

        certificate_id = request.query_params.get('certificate_id')
        if not certificate_id:
            return Response({'detail': 'certificate_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        deleted, _ = StudentCertificate.objects.filter(stu_id=student_id, certificate_id=certificate_id).delete()
        if not deleted:
            return Response({'detail': 'No uploaded certificate found for this type.'}, status=status.HTTP_404_NOT_FOUND)

        return Response({'detail': 'Certificate removed.'})


class FeeSummaryView(APIView):
    """Student-wise, month-wise due/paid/balance summary, filterable by
    class, section, session, month range, fee head, and new/old student type.

    When `head_name` is given, the due/discount/paid/balance shown are for
    that one fee head only (students whose class doesn't have that head are
    excluded) instead of the student's overall total."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        if params.get('class_name'):
            students = students.filter(class_name=params['class_name'])
        if params.get('section'):
            students = students.filter(section=params['section'])
        if params.get('type'):
            students = students.filter(type=params['type'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        from_month = params.get('from_month')
        to_month = params.get('to_month')
        months = None
        if from_month in MONTH_COLUMNS and to_month in MONTH_COLUMNS:
            i, j = MONTH_COLUMNS.index(from_month), MONTH_COLUMNS.index(to_month)
            if i <= j:
                months = MONTH_COLUMNS[i:j + 1]

        head_name = (params.get('head_name') or '').strip().lower()

        results = []
        for student in students.order_by('student_name')[:500]:
            breakdown = get_student_monthly_breakdown(student, months=months)
            if not breakdown['fee_structure']:
                continue

            if head_name:
                head = next((h for h in breakdown['fee_structure'] if h['head_name'].strip().lower() == head_name), None)
                if not head:
                    continue
                due, discount, paid, balance = head['annual_total'], head['annual_discount'], head['paid'], head['balance']
            else:
                due, discount, paid, balance = (
                    breakdown['total_due'], breakdown['total_discount'],
                    breakdown['total_paid'], breakdown['total_balance'],
                )

            resolved_class, resolved_section = resolve_student_class_section(student)
            results.append({
                'student_id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'type': student.type,
                'total_due': due,
                'total_discount': discount,
                'total_paid': paid,
                'total_balance': balance,
            })

        return Response(results)


class HeadwiseCollectionReportView(APIView):
    """Fee Management > Head-wise Collection Report — per fee head, how much
    each student has paid (and still owes) in that head. Filterable by
    class, section, session and head_name; when head_name is omitted, every
    head is included (one row per student per head)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        if params.get('class_name'):
            students = students.filter(class_name=params['class_name'])
        if params.get('section'):
            students = students.filter(section=params['section'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        head_name = (params.get('head_name') or '').strip().lower()

        results = []
        for student in students.order_by('student_name')[:500]:
            breakdown = get_student_monthly_breakdown(student)
            if not breakdown['fee_structure']:
                continue

            resolved_class, resolved_section = resolve_student_class_section(student)
            for head in breakdown['fee_structure']:
                if head_name and head['head_name'].strip().lower() != head_name:
                    continue
                results.append({
                    'student_id': student.id,
                    'admission_no': student.admission_no,
                    'student_name': student.student_name,
                    'class_name': resolved_class,
                    'section': resolved_section,
                    'head_name': head['head_name'],
                    'total_due': head['annual_total'],
                    'total_discount': head['annual_discount'],
                    'total_paid': head['paid'],
                    'total_balance': head['balance'],
                })

        return Response(results)


class FeeHeadNamesView(APIView):
    """Distinct fee head names available for the current session — powers
    the Head filter dropdown on Fee Summary. Always includes 'Transport'
    since it's a dedicated column independent of any class's FeeAmount rows."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        session = request.query_params.get('session') or current_session_year()
        qs = FeeAmount.objects.filter(type='new')
        if session:
            qs = qs.filter(session=session)
        names = sorted({n for n in qs.values_list('head_name', flat=True).distinct() if n})
        if 'Transport' not in names:
            names.append('Transport')
        return Response(names)


class PeriodDefaulterView(APIView):
    """Fee Management's Defaulter Report — students who haven't fully paid
    for a chosen month range (defaults to the full year if no range given),
    filterable by class and section. Unlike the Fee Reports > Fee
    Defaulters page (annual total, class+head filters), this checks the
    balance for ONLY the selected month range."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        if params.get('class_name'):
            students = students.filter(class_name=params['class_name'])
        if params.get('section'):
            students = students.filter(section=params['section'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        from_month = params.get('from_month')
        to_month = params.get('to_month')
        months = None
        if from_month in MONTH_COLUMNS and to_month in MONTH_COLUMNS:
            i, j = MONTH_COLUMNS.index(from_month), MONTH_COLUMNS.index(to_month)
            if i <= j:
                months = MONTH_COLUMNS[i:j + 1]

        results = []
        for student in students.order_by('student_name')[:500]:
            breakdown = get_student_monthly_breakdown(student, months=months)
            if not breakdown['fee_structure']:
                continue

            due = discount = paid = balance = 0.0
            for head in breakdown['fee_structure']:
                for m in head['months']:
                    due += m['due']
                    discount += m['discount']
                    paid += m['paid']
                    balance += m['balance']

            if balance <= 0:
                continue  # fully paid for this period — not a defaulter

            resolved_class, resolved_section = resolve_student_class_section(student)
            results.append({
                'student_id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'father_mobile': student.father_mobile,
                'total_due': due,
                'total_discount': discount,
                'total_paid': paid,
                'total_balance': balance,
            })

        return Response(results)


class FeeBillStudentsView(APIView):
    """Fee Management > Fee Bill Generation — defaulter students for ONE
    selected month (class/section filterable), each with a full per-head
    itemized breakdown for that month so a printable bill can be built
    entirely from this one response (no per-student follow-up calls)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        month = params.get('month')
        if month not in MONTH_COLUMNS:
            return Response({'detail': 'A valid month is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = params.get('session') or current_session_year()
        students = Student.objects.filter(status='active')
        if session:
            students = students.filter(session=session)
        if params.get('class_name'):
            students = students.filter(class_name=params['class_name'])
        if params.get('section'):
            students = students.filter(section=params['section'])

        results = []
        for student in students.order_by('student_name')[:500]:
            breakdown = get_student_monthly_breakdown(student, months=[month])
            if not breakdown['fee_structure']:
                continue

            heads = []
            total_due = total_discount = total_paid = total_balance = 0.0
            for head in breakdown['fee_structure']:
                m = next((mm for mm in head['months'] if mm['month'] == month), None)
                if not m or m['due'] <= 0:
                    continue
                heads.append({
                    'head_name': head['head_name'], 'due': m['due'],
                    'discount': m['discount'], 'paid': m['paid'], 'balance': m['balance'],
                })
                total_due += m['due']
                total_discount += m['discount']
                total_paid += m['paid']
                total_balance += m['balance']

            if total_balance <= 0 or not heads:
                continue  # fully paid for this month — not a defaulter

            resolved_class, resolved_section = resolve_student_class_section(student)
            results.append({
                'student_id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'father_name': student.father_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'month': month, 'month_name': MONTH_NAME_MAP[month],
                'heads': heads,
                'total_due': round(total_due, 2),
                'total_discount': round(total_discount, 2),
                'total_paid': round(total_paid, 2),
                'total_balance': round(total_balance, 2),
            })

        return Response(results)


class FeeTransactionView(generics.ListAPIView):
    """Daily Transaction Report — FeePaid ledger rows (both REGULAR fee
    payments and EXTRA/registration payments) with student name/class joined
    in, filterable by date range, mode, and type."""
    serializer_class = FeePaidSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = FeePaid.objects.all().order_by('-date', '-created_at')
        params = self.request.query_params
        session = params.get('session') or current_session_year()
        if session:
            qs = qs.filter(session=session)
        if params.get('from_date') and params.get('to_date'):
            qs = qs.filter(date__range=[params['from_date'], params['to_date']])
        if params.get('mode'):
            qs = qs.filter(mode=params['mode'])
        if params.get('type'):
            qs = qs.filter(type=params['type'])
        return qs

    def list(self, request, *args, **kwargs):
        from apps.masters.models import Student

        qs = self.filter_queryset(self.get_queryset())
        student_ids = list(qs.filter(type='REGULAR').values_list('stu_id', flat=True).distinct())
        query_ids = list(qs.filter(type='EXTRA').values_list('stu_id', flat=True).distinct())
        students = {s.id: s for s in Student.objects.filter(id__in=student_ids)}
        queries = {q.id: q for q in AdmissionQuery.objects.filter(id__in=query_ids)}

        search = request.query_params.get('search', '').strip().lower()
        rows = []
        for p in qs:
            if p.type == 'REGULAR':
                student = students.get(p.stu_id)
                name = student.student_name if student else '—'
                admission_no = student.admission_no if student else ''
                resolved_class, resolved_section = resolve_student_class_section(student) if student else ('', '')
            else:  # EXTRA — stu_id holds the admission_query's id, not a real student id
                query = queries.get(p.stu_id)
                name = query.student_name if query else '—'
                admission_no = ''
                resolved_class, resolved_section = (query.class_name, '') if query else ('', '')

            if search and search not in name.lower() and search not in admission_no.lower():
                continue

            heads = []
            for i in range(1, 21):
                val = getattr(p, f'head{i}', None)
                if val:
                    heads.append({'head_number': i, 'amount': float(val)})

            rows.append({
                'id': p.id,
                'rec_no': p.rec_no,
                'date': p.date,
                'type': p.type,
                'student_id': p.stu_id,
                'student_name': name,
                'admission_no': admission_no,
                'class_name': resolved_class,
                'section': resolved_section,
                'amount': float(p.amount),
                'transport_amount': float(p.transport_amount) if p.transport_amount else 0,
                'mode': p.mode,
                'month': p.month,
                'heads': heads,
                'remarks': p.remarks,
                'trans_id': p.trans_id,
            })
        return Response(rows)


# Mirrors FeeStructure.due_date's existing "day of month fee is due"
# convention (default=10) — used to derive a due date from the month-wise
# StudentFeeDetail columns (head{n}_apr..head{n}_mar) for aging/overdue
# calculations, since no per-invoice due-date field exists anywhere on the
# live fee tables.
DUE_DAY_OF_MONTH = 10
MONTH_TO_CALENDAR = {  # abbr -> (calendar month number, year offset from session start year)
    'apr': (4, 0), 'may': (5, 0), 'jun': (6, 0), 'jul': (7, 0),
    'aug': (8, 0), 'sep': (9, 0), 'oct': (10, 0), 'nov': (11, 0),
    'dec': (12, 0), 'jan': (1, 1), 'feb': (2, 1), 'mar': (3, 1),
}


class FeeDashboardView(APIView):
    """Single aggregated payload for the Fee Management dashboard — built
    entirely from existing tables (Student, StudentFeeDetail via
    get_student_monthly_breakdown, FeePaid, FeeReceipt). No new
    models/fields; session-scoped automatically via current_session_year()."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student
        from datetime import date

        session = request.query_params.get('session') or current_session_year()
        today = timezone.now().date()

        session_start_year = None
        if session and '-' in session:
            try:
                session_start_year = int(session.split('-')[0])
            except ValueError:
                pass

        def due_date_for(month_abbr):
            if not session_start_year:
                return None
            cal_month, yr_off = MONTH_TO_CALENDAR[month_abbr]
            return date(session_start_year + yr_off, cal_month, DUE_DAY_OF_MONTH)

        students_qs = Student.objects.filter(status='active')
        if session:
            students_qs = students_qs.filter(session=session)
        students = list(students_qs.order_by('student_name')[:500])

        total_due = total_discount = total_paid = 0.0
        month_expected = {m: 0.0 for m in MONTH_COLUMNS}
        aging_buckets = {'0-30': 0.0, '31-60': 0.0, '61-90': 0.0, '90+': 0.0}
        class_expected, class_collected = {}, {}
        recovery_rows = []

        for student in students:
            breakdown = get_student_monthly_breakdown(student)
            if not breakdown['fee_structure']:
                continue

            total_due += breakdown['total_due']
            total_discount += breakdown['total_discount']
            total_paid += breakdown['total_paid']

            resolved_class, resolved_section = resolve_student_class_section(student)
            net_due = breakdown['total_due'] - breakdown['total_discount']
            class_expected[resolved_class] = class_expected.get(resolved_class, 0) + net_due
            class_collected[resolved_class] = class_collected.get(resolved_class, 0) + breakdown['total_paid']

            for head in breakdown['fee_structure']:
                for m in head['months']:
                    month_expected[m['month']] += (m['due'] - m['discount'])

            balance = breakdown['total_balance']
            if balance <= 0:
                continue

            oldest_overdue_days = 0
            for head in breakdown['fee_structure']:
                for m in head['months']:
                    if m['balance'] <= 0:
                        continue
                    dd = due_date_for(m['month'])
                    if not dd or dd > today:
                        continue
                    age = (today - dd).days
                    oldest_overdue_days = max(oldest_overdue_days, age)
                    if age <= 30:
                        aging_buckets['0-30'] += m['balance']
                    elif age <= 60:
                        aging_buckets['31-60'] += m['balance']
                    elif age <= 90:
                        aging_buckets['61-90'] += m['balance']
                    else:
                        aging_buckets['90+'] += m['balance']

            if oldest_overdue_days >= 60 or balance >= 10000:
                priority = 'HIGH'
            elif oldest_overdue_days >= 30 or balance >= 5000:
                priority = 'MEDIUM'
            else:
                priority = 'LOW'

            recovery_rows.append({
                'student_id': student.id,
                'student_name': student.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'father_mobile': student.father_mobile,
                'amount_due': round(balance, 2),
                'overdue_days': oldest_overdue_days,
                'priority': priority,
            })

        recovery_rows.sort(key=lambda r: r['amount_due'], reverse=True)

        # Today's / this month's collection — REGULAR ledger only, same
        # definition as Total Collected, for direct comparability.
        regular_qs = FeePaid.objects.filter(type='REGULAR')
        if session:
            regular_qs = regular_qs.filter(session=session)
        today_collection = regular_qs.filter(date=today).aggregate(total=Sum('amount'))['total'] or 0
        month_collection = regular_qs.filter(date__year=today.year, date__month=today.month).aggregate(total=Sum('amount'))['total'] or 0

        month_collected = {m: 0.0 for m in MONTH_COLUMNS}
        for p in regular_qs.filter(month__in=MONTH_COLUMNS).values('month').annotate(total=Sum('amount')):
            month_collected[p['month']] = float(p['total'] or 0)

        monthly_trend = [
            {'month': MONTH_NAME_MAP[m], 'expected': round(month_expected[m], 2), 'collected': round(month_collected[m], 2)}
            for m in MONTH_COLUMNS
            if month_expected[m] > 0 or month_collected[m] > 0
        ]

        class_collection = []
        for cname in sorted(class_expected.keys()):
            expected = class_expected[cname]
            collected = class_collected.get(cname, 0)
            class_collection.append({
                'class_name': cname,
                'expected': round(expected, 2),
                'collected': round(collected, 2),
                'pct': round((collected / expected) * 100, 1) if expected > 0 else 0,
            })

        payment_mode_today = list(
            regular_qs.filter(date=today).values('mode').annotate(count=Count('id'), amount=Sum('amount'))
        )

        receipts_qs = FeeReceipt.objects.all()
        if session:
            receipts_qs = receipts_qs.filter(session_year=session)
        from datetime import timedelta
        tomorrow = today + timedelta(days=1)
        cheque_alerts = {
            'due_tomorrow': receipts_qs.filter(status='pending', payment_mode='cheque', cheque_date=tomorrow).count(),
            'bounced': receipts_qs.filter(status='bounced').count(),
            'pending_clearance': receipts_qs.filter(status='pending', payment_mode='cheque').count(),
            'post_dated': receipts_qs.filter(status='pending', payment_mode='cheque', cheque_date__gt=today).count(),
        }

        total_expected = total_due
        total_collected = total_paid
        total_pending = max(0.0, total_due - total_discount - total_paid)
        overdue_30plus = aging_buckets['31-60'] + aging_buckets['61-90'] + aging_buckets['90+']

        return Response({
            'stats': {
                'total_expected': round(total_expected, 2),
                'total_collected': round(total_collected, 2),
                'total_pending': round(total_pending, 2),
                'total_defaulters': len(recovery_rows),
                'today_collection': round(float(today_collection), 2),
                'month_collection': round(float(month_collection), 2),
                'overdue_30plus': round(overdue_30plus, 2),
                'bounced_cheques': cheque_alerts['bounced'],
            },
            'monthly_trend': monthly_trend,
            'due_aging': {k: round(v, 2) for k, v in aging_buckets.items()},
            'class_collection': class_collection,
            'payment_mode_today': payment_mode_today,
            'cheque_alerts': cheque_alerts,
            'recovery_list': recovery_rows,
            'top_defaulters': recovery_rows[:10],
        })


# ─── Activity Log ────────────────────────────────────────────────────────────
class ActivityLogView(APIView):
    """
    GET  /fees/activity-log/
    Returns paginated activity log with per-module/action summary.
    Query params: module, sub_module, action, from_date, to_date, search, page
    """
    permission_classes = [IsSchoolAdmin | IsSchoolStaff]

    def get(self, request):
        from .models import ActivityLog
        from django.db.models import Count

        qs = ActivityLog.objects.all()

        # ── filters ────────────────────────────────────────────────────
        module     = request.query_params.get('module')
        sub_module = request.query_params.get('sub_module')
        action     = request.query_params.get('action')
        from_date  = request.query_params.get('from_date')
        to_date    = request.query_params.get('to_date')
        search     = request.query_params.get('search')

        if module:     qs = qs.filter(module=module)
        if sub_module: qs = qs.filter(sub_module=sub_module)
        if action:     qs = qs.filter(action=action)
        if from_date:  qs = qs.filter(created_at__date__gte=from_date)
        if to_date:    qs = qs.filter(created_at__date__lte=to_date)
        if search:
            qs = qs.filter(
                Q(description__icontains=search) |
                Q(user_name__icontains=search) |
                Q(record_name__icontains=search)
            )

        # ── summary stats ───────────────────────────────────────────────
        module_summary = (
            qs.values('module')
              .annotate(count=Count('id'))
              .order_by('-count')
        )
        action_summary = (
            qs.values('action')
              .annotate(count=Count('id'))
              .order_by('-count')
        )

        # ── today / week counts ─────────────────────────────────────────
        from django.utils import timezone
        today = timezone.now().date()
        week_start = today - timezone.timedelta(days=6)
        today_count = ActivityLog.objects.filter(created_at__date=today).count()
        week_count  = ActivityLog.objects.filter(created_at__date__gte=week_start).count()

        # ── pagination ─────────────────────────────────────────────────
        page_size = 50
        page  = max(1, int(request.query_params.get('page', 1)))
        total = qs.count()
        rows  = list(qs[(page - 1) * page_size: page * page_size].values(
            'id', 'user_id', 'user_name', 'user_role', 'action',
            'module', 'sub_module', 'description',
            'record_id', 'record_name', 'ip_address', 'created_at',
        ))

        return Response({
            'count':          total,
            'page':           page,
            'page_size':      page_size,
            'today_count':    today_count,
            'week_count':     week_count,
            'results':        rows,
            'module_summary': list(module_summary),
            'action_summary': list(action_summary),
        })
