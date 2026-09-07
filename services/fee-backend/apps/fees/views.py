import urllib3
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Sum, Count, Q, F
from django.db.models.functions import TruncMonth
from django.db import transaction
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from .models import (
    FeeHead, FeeAmount, FeeStructure, DiscountHead, StudentFeeDiscount,
    FeeReceipt, FeeReceiptItem, AdditionalFee, DepositFee,
    BookSet, Book, BookSale, UniformItem, UniformSale, UniformSaleItem,
    UniformReturn, UniformReturnItem,
    StudentAdditionalHead, AdmitCard, IDCard,
    AdmissionQuery, FeePaid, FeePaidOnline, StudentFeeDetail, StudentFeeHeadMonthDiscount,
    DiscountCategory,
    ExpenseHead, ExpenseSubhead, ExpenseAccount, DailyExpense,
)
from .serializers import (
    FeeHeadSerializer, FeeAmountSerializer, FeeStructureSerializer, DiscountHeadSerializer,
    StudentFeeDiscountSerializer, FeeReceiptSerializer, FeeReceiptListSerializer,
    PayFeeSerializer, AdditionalFeeSerializer, DepositFeeSerializer,
    BookSetSerializer, BookSerializer, BookSaleSerializer,
    UniformItemSerializer, UniformSaleSerializer, UniformSaleListSerializer,
    UniformReturnSerializer,
    StudentAdditionalHeadSerializer, AdmitCardSerializer,
    AdmissionQuerySerializer, AdmissionQueryListSerializer, FeePaidSerializer,
    StudentFeeHeadMonthDiscountSerializer, DiscountCategorySerializer,
    ExpenseHeadSerializer, ExpenseSubheadSerializer, ExpenseAccountSerializer, DailyExpenseSerializer,
)
from utils.permissions import IsSchoolAdmin, IsSchoolStaff
from utils.student_auth import IsStudent
from utils.teacher_auth import IsTeacher
from utils.session import SessionScopedMixin, current_session_year, resolve_session_field
from types import SimpleNamespace
import uuid


def generate_receipt_no(prefix='R'):
    return f"{prefix}{timezone.now().strftime('%Y%m%d')}{str(uuid.uuid4().int)[:6]}"


def normalize_fee_type(type_value):
    """FeeAmount.type stores 'OLD'/'NEW' (upper-case) — Student.type and
    AdmissionQuery.type store lowercase 'old'/'new'. Every place that
    filters/creates a FeeAmount row from one of those goes through this
    first so the two conventions don't silently fail to match."""
    return (type_value or 'NEW').upper()


class FeeHeadListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    """Fee Heads is one-row-per-session: a session's heads are entered once,
    then only edited (via FeeHeadDetailView) — never re-created."""
    serializer_class = FeeHeadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = FeeHead.objects.all().order_by('-created_at')

    def create(self, request, *args, **kwargs):
        session_year = current_session_year()
        if session_year and FeeHead.objects.filter(session=session_year).exists():
            return Response(
                {'detail': f'Fee heads are already configured for session {session_year}. Edit the existing record instead of adding a new one.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().create(request, *args, **kwargs)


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
    queryset = FeeAmount.objects.all().order_by('class_id', 'type')

    def get_queryset(self):
        qs = super().get_queryset()
        class_id = self.request.query_params.get('class_id')
        type_param = self.request.query_params.get('type')
        if class_id:
            qs = qs.filter(class_id=class_id)
        if type_param:
            qs = qs.filter(type=normalize_fee_type(type_param))
        return qs

    def create(self, request, *args, **kwargs):
        # Bulk create for multiple fee heads
        data_list = request.data if isinstance(request.data, list) else [request.data]
        for item in data_list:
            if item.get('type'):
                item['type'] = normalize_fee_type(item['type'])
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
        from apps.masters.models import Student

        serializer = PayFeeSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        items_data = data.pop('items')

        student = Student.objects.filter(id=data['student_id']).first()
        if student is None:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        total = sum(item.get('amount', 0) for item in items_data)
        discount = sum(item.get('discount', 0) for item in items_data)
        late_fine = data.get('late_fine', 0)
        net = total - discount + late_fine

        receipt = FeeReceipt.objects.create(
            receipt_no=generate_receipt_no(),
            student_id=data['student_id'],
            student_name=data['student_name'],
            class_id=student.class_id,
            sec_id=student.sec_id,
            admission_no=data['admission_no'],
            session=current_session_year() or data['session'],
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
    queryset = FeeReceipt.objects.select_related('class_id', 'sec_id')

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get('student_id'):
            qs = qs.filter(student_id=params['student_id'])
        if params.get('date'):
            qs = qs.filter(payment_date=params['date'])
        if params.get('from_date') and params.get('to_date'):
            qs = qs.filter(payment_date__range=[params['from_date'], params['to_date']])
        if params.get('class_id'):
            qs = qs.filter(class_id=params['class_id'])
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
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])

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
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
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
    """Uniform Items master. GET is available to staff too (the Sell Uniform
    page needs to browse the catalog) — only create/edit/delete stay
    admin-only, enforced per-method below."""
    serializer_class = UniformItemSerializer
    queryset = UniformItem.objects.filter(is_active=True)

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsSchoolAdmin()]
        return [IsSchoolStaff()]

    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(name__icontains=search)
        return qs


class UniformSaleView(APIView):
    """Sell Uniform — server computes every price/total from UniformItem.price
    (never trusts client-sent amounts), validates stock per line, then
    atomically creates the sale + items and decrements stock."""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        data = request.data
        items_data = data.get('items', [])
        if not items_data:
            return Response({'detail': 'At least one item is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not data.get('student_id'):
            return Response({'detail': 'student_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        from apps.masters.models import Student
        student = Student.objects.filter(id=data['student_id']).first()
        if student is None:
            return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        item_ids = [i['uniform_item_id'] for i in items_data]
        catalog = {u.id: u for u in UniformItem.objects.filter(id__in=item_ids, is_active=True)}

        line_items = []
        sub_total = 0
        for row in items_data:
            uniform_item = catalog.get(row['uniform_item_id'])
            if uniform_item is None:
                return Response({'detail': f"Uniform item {row['uniform_item_id']} not found."}, status=status.HTTP_400_BAD_REQUEST)
            qty = int(row.get('quantity') or 0)
            if qty <= 0:
                return Response({'detail': f'Invalid quantity for {uniform_item.name}.'}, status=status.HTTP_400_BAD_REQUEST)
            if qty > uniform_item.stock:
                return Response(
                    {'detail': f'{uniform_item.name} ({uniform_item.size}) has only {uniform_item.stock} in stock.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            unit_price = float(uniform_item.price)
            total_price = unit_price * qty
            sub_total += total_price
            line_items.append({'uniform_item': uniform_item, 'quantity': qty, 'unit_price': unit_price, 'total_price': total_price})

        discount_type = data.get('discount_type', 'amount')
        discount_value = float(data.get('discount_value') or 0)
        discount_amount = discount_value if discount_type == 'amount' else sub_total * discount_value / 100
        discount_amount = min(discount_amount, sub_total)
        taxable = sub_total - discount_amount

        gst_percent = float(data.get('gst_percent') or 0)
        gst_amount = taxable * gst_percent / 100
        grand_total = taxable + gst_amount

        paid_amount = float(data.get('paid_amount') if data.get('paid_amount') is not None else grand_total)
        paid_amount = max(0.0, min(paid_amount, grand_total))
        due_amount = max(0.0, grand_total - paid_amount)

        with transaction.atomic():
            sale = UniformSale.objects.create(
                student_id=data['student_id'],
                student_name=data.get('student_name', ''),
                admission_no=data.get('admission_no', ''),
                class_id=student.class_id,
                sec_id=student.sec_id,
                sale_date=data.get('sale_date', str(timezone.now().date())),
                sub_total=round(sub_total, 2),
                discount_type=discount_type,
                discount_value=discount_value,
                discount_amount=round(discount_amount, 2),
                gst_percent=gst_percent,
                gst_amount=round(gst_amount, 2),
                total_amount=round(grand_total, 2),
                paid_amount=round(paid_amount, 2),
                due_amount=round(due_amount, 2),
                payment_mode=data.get('payment_mode', 'cash'),
                receipt_no=generate_receipt_no('US'),
                collected_by=request.user.id,
            )
            for li in line_items:
                UniformSaleItem.objects.create(
                    sale=sale,
                    uniform_item=li['uniform_item'],
                    quantity=li['quantity'],
                    unit_price=li['unit_price'],
                    total_price=li['total_price'],
                )
                UniformItem.objects.filter(id=li['uniform_item'].id).update(stock=F('stock') - li['quantity'])

        from utils.activity import log_activity
        log_activity(
            request, action='create', module='Fee', sub_module='UniformSale',
            description=f"Uniform sale #{sale.receipt_no} for {sale.student_name} — {len(line_items)} item(s), total {sale.total_amount}.",
            record_id=sale.id, record_name=sale.receipt_no,
        )
        return Response(UniformSaleSerializer(sale).data, status=status.HTTP_201_CREATED)


class UniformSaleListView(generics.ListAPIView):
    """Sale History — filter by date range, student, invoice/receipt no,
    class and payment status (paid/partial/unpaid/cancelled). Unpaginated
    (like the other filtered list endpoints in this file) — the frontend
    always applies filters rather than paging through everything."""
    serializer_class = UniformSaleListSerializer
    permission_classes = [IsSchoolStaff]
    pagination_class = None
    queryset = UniformSale.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get('student_id'):
            qs = qs.filter(student_id=params['student_id'])
        if params.get('search'):
            search = params['search']
            qs = qs.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search) | Q(receipt_no__icontains=search)
            )
        if params.get('date'):
            qs = qs.filter(sale_date=params['date'])
        if params.get('from_date') and params.get('to_date'):
            qs = qs.filter(sale_date__range=[params['from_date'], params['to_date']])
        if params.get('class_id'):
            qs = qs.filter(class_id=params['class_id'])
        payment_status = params.get('payment_status')
        if payment_status == 'cancelled':
            qs = qs.filter(status='cancelled')
        elif payment_status == 'paid':
            qs = qs.filter(status='completed', due_amount__lte=0)
        elif payment_status == 'unpaid':
            qs = qs.filter(status='completed', paid_amount__lte=0)
        elif payment_status == 'partial':
            qs = qs.filter(status='completed', paid_amount__gt=0, due_amount__gt=0)
        return qs[:500]


class UniformSaleDetailView(generics.RetrieveAPIView):
    """Full sale detail (with line items + any returns) — used for View/Print."""
    serializer_class = UniformSaleSerializer
    permission_classes = [IsSchoolStaff]
    queryset = UniformSale.objects.all()


class CancelUniformSaleView(APIView):
    """Delete Invoice (Sale History action) — soft-cancels the sale, restocks
    every line item, admin-only. Mirrors CancelReceiptView's convention."""
    permission_classes = [IsSchoolAdmin]

    def post(self, request, pk):
        try:
            sale = UniformSale.objects.get(pk=pk)
        except UniformSale.DoesNotExist:
            return Response({'detail': 'Sale not found.'}, status=status.HTTP_404_NOT_FOUND)
        if sale.status == 'cancelled':
            return Response({'detail': 'Sale already cancelled.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            for item in sale.items.all():
                still_held = item.quantity - item.returned_qty
                if still_held > 0:
                    UniformItem.objects.filter(id=item.uniform_item_id).update(stock=F('stock') + still_held)
            sale.status = 'cancelled'
            sale.remarks = request.data.get('reason', 'Cancelled by admin')
            sale.save(update_fields=['status', 'remarks'])

        from utils.activity import log_activity
        log_activity(
            request, action='delete', module='Fee', sub_module='UniformSale',
            description=f"Uniform sale #{sale.receipt_no} cancelled. Reason: {sale.remarks}",
            record_id=sale.id, record_name=sale.receipt_no,
        )
        return Response(UniformSaleSerializer(sale).data)


class UniformReturnView(APIView):
    """Return Uniform — full or partial quantity against an existing sale's
    line items. Admin-only. Increments stock back and generates a Return
    Receipt (UniformReturn), leaving the original invoice untouched."""
    permission_classes = [IsSchoolAdmin]

    def post(self, request):
        data = request.data
        sale_id = data.get('sale_id')
        items_data = data.get('items', [])
        if not (sale_id and items_data):
            return Response({'detail': 'sale_id and items are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            sale = UniformSale.objects.get(pk=sale_id)
        except UniformSale.DoesNotExist:
            return Response({'detail': 'Sale not found.'}, status=status.HTTP_404_NOT_FOUND)
        if sale.status == 'cancelled':
            return Response({'detail': 'This sale has been cancelled — nothing to return.'}, status=status.HTTP_400_BAD_REQUEST)

        sale_items = {si.id: si for si in sale.items.all()}
        return_lines, refund_total = [], 0
        for row in items_data:
            sale_item = sale_items.get(row.get('sale_item_id'))
            if sale_item is None:
                return Response({'detail': 'Invalid sale item for this sale.'}, status=status.HTTP_400_BAD_REQUEST)
            qty = int(row.get('quantity') or 0)
            returnable = sale_item.quantity - sale_item.returned_qty
            if qty <= 0 or qty > returnable:
                return Response(
                    {'detail': f'{sale_item.uniform_item.name} — only {returnable} unit(s) can still be returned.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            refund = float(sale_item.unit_price) * qty
            refund_total += refund
            return_lines.append({'sale_item': sale_item, 'quantity': qty, 'unit_price': sale_item.unit_price, 'refund_amount': round(refund, 2)})

        with transaction.atomic():
            uniform_return = UniformReturn.objects.create(
                sale=sale,
                return_date=data.get('return_date', str(timezone.now().date())),
                receipt_no=generate_receipt_no('UR'),
                refund_amount=round(refund_total, 2),
                reason=data.get('reason', ''),
                processed_by=request.user.id,
            )
            for rl in return_lines:
                UniformReturnItem.objects.create(
                    uniform_return=uniform_return,
                    sale_item=rl['sale_item'],
                    quantity=rl['quantity'],
                    unit_price=rl['unit_price'],
                    refund_amount=rl['refund_amount'],
                )
                UniformSaleItem.objects.filter(id=rl['sale_item'].id).update(returned_qty=F('returned_qty') + rl['quantity'])
                UniformItem.objects.filter(id=rl['sale_item'].uniform_item_id).update(stock=F('stock') + rl['quantity'])

        from utils.activity import log_activity
        log_activity(
            request, action='delete', module='Fee', sub_module='UniformReturn',
            description=f"Uniform return #{uniform_return.receipt_no} against sale #{sale.receipt_no}, refund {uniform_return.refund_amount}.",
            record_id=uniform_return.id, record_name=uniform_return.receipt_no,
        )
        return Response(UniformReturnSerializer(uniform_return).data, status=status.HTTP_201_CREATED)


class UniformReturnDetailView(generics.RetrieveAPIView):
    """Standalone Return Receipt lookup, for the return print page."""
    serializer_class = UniformReturnSerializer
    permission_classes = [IsSchoolStaff]
    queryset = UniformReturn.objects.all()


class UniformReportsView(APIView):
    """Uniform Reports — one endpoint, `report_type` picks the shape:
    daily | monthly | product | student | stock | low_stock."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        params = request.query_params
        report_type = params.get('report_type', 'daily')
        sales = UniformSale.objects.filter(status='completed')
        if params.get('from_date') and params.get('to_date'):
            sales = sales.filter(sale_date__range=[params['from_date'], params['to_date']])

        if report_type == 'daily':
            rows = sales.values('sale_date').annotate(count=Count('id'), amount=Sum('total_amount')).order_by('-sale_date')
            return Response([{'date': r['sale_date'], 'count': r['count'], 'amount': float(r['amount'] or 0)} for r in rows])

        if report_type == 'monthly':
            rows = (
                sales.annotate(month=TruncMonth('sale_date'))
                .values('month').annotate(count=Count('id'), amount=Sum('total_amount')).order_by('-month')
            )
            return Response([{'month': r['month'], 'count': r['count'], 'amount': float(r['amount'] or 0)} for r in rows])

        if report_type == 'product':
            rows = (
                UniformSaleItem.objects.filter(sale__in=sales)
                .values('uniform_item__name', 'uniform_item__size')
                .annotate(qty_sold=Sum('quantity'), revenue=Sum('total_price'))
                .order_by('-revenue')
            )
            return Response([
                {'product': r['uniform_item__name'], 'size': r['uniform_item__size'], 'qty_sold': r['qty_sold'], 'revenue': float(r['revenue'] or 0)}
                for r in rows
            ])

        if report_type == 'student':
            rows = sales.values('student_id', 'student_name', 'admission_no').annotate(
                invoices=Count('id'), amount=Sum('total_amount')
            ).order_by('-amount')
            return Response([
                {'student_id': r['student_id'], 'student_name': r['student_name'], 'admission_no': r['admission_no'],
                 'invoices': r['invoices'], 'amount': float(r['amount'] or 0)}
                for r in rows
            ])

        if report_type in ('stock', 'low_stock'):
            items = UniformItem.objects.filter(is_active=True).order_by('name', 'size')
            if report_type == 'low_stock':
                threshold = int(params.get('threshold') or 10)
                items = items.filter(stock__lte=threshold)
            return Response([
                {
                    'id': i.id, 'name': i.name, 'size': i.size, 'stock': i.stock,
                    'price': float(i.price), 'stock_value': round(i.stock * float(i.price), 2),
                }
                for i in items
            ])

        return Response({'detail': f'Unknown report_type: {report_type}'}, status=status.HTTP_400_BAD_REQUEST)


class DepositFeeListCreateView(generics.ListCreateAPIView):
    serializer_class = DepositFeeSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = DepositFee.objects.all()
        if self.request.query_params.get('student_id'):
            qs = qs.filter(student_id=self.request.query_params['student_id'])
        return qs


class AdditionalFeeListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    # Was a plain ListCreateAPIView with no session filter at all, so every
    # session's heads leaked into every other session's list (e.g. 2025-2026
    # heads showing up while viewing 2026-2027). SessionScopedMixin scopes
    # the list to the active session and auto-injects it on create.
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

        if params.get('class_id') or params.get('section_id'):
            students = Student.objects.filter(is_shown='YES')
            if session:
                students = students.filter(session=session)
            if params.get('class_id'):
                students = students.filter(class_id=params['class_id'])
            if params.get('section_id'):
                students = students.filter(sec_id=params['section_id'])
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


class AdditionalFeeDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AdditionalFeeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = AdditionalFee.objects.all()


class StudentAdditionalHeadListView(APIView):
    """List Additional Heads assigned to one student — feeds the Assign
    Additional Head modal's "already assigned" list on the student profile."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        student_id = request.query_params.get('student_id')
        if not student_id:
            return Response({'detail': 'student_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        rows = (
            StudentAdditionalHead.objects.filter(stu_id=student_id)
            .select_related('additional_head').order_by('additional_head__name', 'month')
        )
        return Response(StudentAdditionalHeadSerializer(rows, many=True).data)


class AssignAdditionalHeadView(APIView):
    """Assign one Additional Head to a student for one or more months in a
    single call. A (student, head, month) combo that's already assigned is
    silently skipped rather than erroring, so resubmitting a mixed batch of
    new + already-assigned months is safe and idempotent."""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        data = request.data
        student_id = data.get('student_id')
        head_id = data.get('additional_head_id')
        months = data.get('months', [])
        if not (student_id and head_id and months):
            return Response({'detail': 'student_id, additional_head_id and months are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            head = AdditionalFee.objects.get(pk=head_id, is_active=True)
        except AdditionalFee.DoesNotExist:
            return Response({'detail': 'Additional head not found.'}, status=status.HTTP_404_NOT_FOUND)

        session = data.get('session') or current_session_year() or head.session

        created, skipped = [], []
        for month in months:
            obj, was_created = StudentAdditionalHead.objects.get_or_create(
                stu_id=student_id, additional_head=head, month=month, session=session,
                defaults={'amount': head.amount, 'assigned_by': request.user.id},
            )
            (created if was_created else skipped).append(month)

        if created:
            from utils.activity import log_activity
            log_activity(
                request, action='create', module='Fee', sub_module='AdditionalHead',
                description=f"Assigned '{head.name}' to student #{student_id} for {', '.join(created)}.",
                record_id=student_id, record_name=head.name,
            )

        rows = (
            StudentAdditionalHead.objects.filter(stu_id=student_id)
            .select_related('additional_head').order_by('additional_head__name', 'month')
        )
        detail = f"Assigned for {len(created)} month(s)."
        if skipped:
            detail += f" Already assigned for {', '.join(skipped)} — skipped."
        return Response({
            'created_months': created,
            'skipped_months': skipped,
            'detail': detail,
            'assignments': StudentAdditionalHeadSerializer(rows, many=True).data,
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class RemoveAdditionalHeadView(APIView):
    """Remove a single (student, head, month) assignment row — affects only
    that one month, per the Additional Head modal's per-row Remove button."""
    permission_classes = [IsSchoolStaff]

    def delete(self, request, pk):
        try:
            row = StudentAdditionalHead.objects.select_related('additional_head').get(pk=pk)
        except StudentAdditionalHead.DoesNotExist:
            return Response({'detail': 'Assignment not found.'}, status=status.HTTP_404_NOT_FOUND)

        from utils.activity import log_activity
        log_activity(
            request, action='delete', module='Fee', sub_module='AdditionalHead',
            description=f"Removed '{row.additional_head.name}' ({row.month}) from student #{row.stu_id}.",
            record_id=row.stu_id, record_name=row.additional_head.name,
        )
        row.delete()
        return Response({'detail': 'Removed.'})


class AdmissionQueryListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    permission_classes = [IsSchoolStaff]
    queryset = AdmissionQuery.objects.select_related('class_id')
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
- Class: {query.class_id.class_name}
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
                'class_name': query.class_id.class_name,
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


class CancelledAdmissionsReportView(APIView):
    """Students > Cancelled Admissions — admission queries that were
    unapproved (UnapproveAdmissionView sets adm_status='unapproved',
    status='rejected'), with the unapprove remarks/reason shown."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        params = request.query_params
        qs = AdmissionQuery.objects.filter(adm_status='unapproved').select_related('class_id')
        if params.get('session'):
            qs = qs.filter(session=params['session'])
        if params.get('class_id'):
            qs = qs.filter(class_id=params['class_id'])
        if params.get('search'):
            search = params['search']
            qs = qs.filter(
                Q(student_name__icontains=search) | Q(father_name__icontains=search)
            )
        qs = qs.order_by('-updated_at')[:500]

        results = [{
            'id': q.id,
            'student_name': q.student_name,
            'father_name': q.father_name,
            'mother_name': q.mother_name,
            'father_mobile': q.father_mobile,
            'class_name': q.class_id.class_name,
            'session': q.session,
            'type': q.type,
            'query_date': q.query_date,
            'unapproved_at': q.updated_at,
            'remarks': q.remarks,
        } for q in qs]
        return Response(results)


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
            fee_amounts = get_class_fee_amounts(query.class_id, query.session)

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

            from apps.masters.models import SectionMaster
            default_section = SectionMaster.objects.filter(section__iexact='A').first() or SectionMaster.objects.order_by('id').first()
            if default_section is None:
                return Response(
                    {'detail': 'No sections defined yet. Please define at least one section (Section Master) before approving admissions.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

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
                class_id=query.class_id,
                # AdmissionQuery has no section field — default to "Section A"
                # (by name, not a hardcoded id, since SectionMaster ids are
                # not guaranteed stable); staff reassign the real section
                # afterwards via Change Section, same as before this change.
                sec_id=default_section,
                type='new',   # New student
                session=query.session,
                admission_date=timezone.now().date(),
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

            # This is a raw SQL insert (bypasses the ORM), so StudentFeeDetail's
            # Python-level model defaults never apply — every NOT NULL column
            # must be given an explicit value here, including tp_apr..tp_mar
            # (transport fee, zero until Apply Transport is used) and
            # is_transport (route/bus_stop stay NULL — nullable, no transport yet).
            for month_abbr in months_map.values():
                fee_data[f'tp_{month_abbr}'] = 0
            fee_data['is_transport'] = 'NO'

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
                'is_shown': student.is_shown,
                'tc_issue': student.tc_issue,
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
        
        class_id = request.query_params.get('class_id')
        session = request.query_params.get('session') or current_session_year()

        if not class_id:
            return Response(
                {'detail': 'class_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Includes TC-issued students too (flagged via tc_issue in the response)
        # so staff can see/search them rather than have them silently vanish —
        # still excludes plain deactivated students (is_shown='NO' and no TC).
        students = Student.objects.filter(class_id=class_id).filter(Q(is_shown='YES') | Q(tc_issue='YES'))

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
                'father_mobile': s.father_mobile,
                'tc_issue': s.tc_issue,
            })

        return Response(data)


def _serialize_sibling_row(member, student):
    from apps.masters.models import SiblingMember
    resolved_class, resolved_section = resolve_student_class_section(student)
    total = SiblingMember.objects.filter(group_id=member.group_id).count()
    return {
        'group_id': member.group_id,
        'group_code': member.group.group_code,
        'student_id': student.id,
        'student_name': student.student_name,
        'admission_no': student.admission_no,
        'class_name': resolved_class,
        'section': resolved_section,
        'father_name': student.father_name,
        'mother_name': student.mother_name,
        'total_siblings': total,
    }


class SiblingGroupListView(APIView):
    """Sibling Management landing list — one row per (group, student).
    GET: flat list, filterable by class/section/search.
    POST: manual sibling group creation {stu_ids: [id, id, ...]} (2+ required,
    regardless of whether their parents' names match)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student, SiblingMember

        params = request.query_params
        members = SiblingMember.objects.select_related('group').order_by('group_id')
        students = {s.id: s for s in Student.objects.filter(id__in=[m.stu_id for m in members])}

        results = []
        for m in members:
            student = students.get(m.stu_id)
            if not student:
                continue
            if params.get('class_id') and str(student.class_id_id) != str(params['class_id']):
                continue
            if params.get('section_id') and str(student.sec_id_id) != str(params['section_id']):
                continue
            if params.get('search'):
                search = params['search'].lower()
                if search not in student.student_name.lower() and search not in student.admission_no.lower():
                    continue
            results.append(_serialize_sibling_row(m, student))

        results.sort(key=lambda r: (r['group_code'], r['student_name']))
        return Response(results)

    def post(self, request):
        from apps.masters.models import Student, SiblingGroup, SiblingMember

        stu_ids = request.data.get('stu_ids', [])
        if not isinstance(stu_ids, list) or len(stu_ids) < 2:
            return Response({'detail': 'Select at least 2 students to form a sibling group.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            stu_ids = list(dict.fromkeys(int(x) for x in stu_ids))  # dedupe, preserve order
        except (TypeError, ValueError):
            return Response({'detail': 'Invalid student id in selection.'}, status=status.HTTP_400_BAD_REQUEST)

        students = list(Student.objects.filter(id__in=stu_ids))
        if len(students) != len(stu_ids):
            return Response({'detail': 'One or more selected students were not found.'}, status=status.HTTP_400_BAD_REQUEST)

        already = list(SiblingMember.objects.filter(stu_id__in=stu_ids))
        if already:
            already_ids = {a.stu_id for a in already}
            names = [s.student_name for s in students if s.id in already_ids]
            return Response(
                {'detail': f"{', '.join(names)} already belong to a sibling group. Remove them from their existing group first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        group = SiblingGroup.objects.create(created_by=request.user.id)
        SiblingMember.objects.bulk_create([
            SiblingMember(group=group, stu_id=sid, added_by=request.user.id) for sid in stu_ids
        ])
        return Response(
            {'group_id': group.id, 'group_code': group.group_code, 'total_siblings': len(stu_ids)},
            status=status.HTTP_201_CREATED,
        )


class GenerateSiblingsView(APIView):
    """Scan students (optionally scoped to class/section) and auto-group
    those sharing the same father's + mother's name (case/whitespace
    insensitive) into sibling groups. Never duplicates — if some matched
    students already belong to a group, the rest are merged into that same
    group instead of creating a new one."""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        from collections import defaultdict
        from apps.masters.models import Student, SiblingGroup, SiblingMember

        class_id = request.data.get('class_id')
        section_id = request.data.get('section_id')

        students = Student.objects.filter(is_shown='YES').exclude(father_name='').exclude(mother_name='')
        if class_id:
            students = students.filter(class_id=class_id)
        if section_id:
            students = students.filter(sec_id=section_id)

        buckets = defaultdict(list)
        for s in students:
            key = (s.father_name.strip().lower(), s.mother_name.strip().lower())
            buckets[key].append(s)

        existing_membership = {m.stu_id: m.group_id for m in SiblingMember.objects.all()}

        created, updated, grouped_students = 0, 0, 0
        for group_students in buckets.values():
            if len(group_students) < 2:
                continue

            existing_group_ids = {existing_membership[s.id] for s in group_students if s.id in existing_membership}
            if existing_group_ids:
                target_group = SiblingGroup.objects.get(id=sorted(existing_group_ids)[0])
                new_members = 0
                for s in group_students:
                    if s.id not in existing_membership:
                        SiblingMember.objects.create(group=target_group, stu_id=s.id, added_by=request.user.id)
                        existing_membership[s.id] = target_group.id
                        new_members += 1
                if new_members:
                    target_group.save(update_fields=['updated_at'])
                    updated += 1
                    grouped_students += new_members
            else:
                group = SiblingGroup.objects.create(created_by=request.user.id)
                SiblingMember.objects.bulk_create([
                    SiblingMember(group=group, stu_id=s.id, added_by=request.user.id) for s in group_students
                ])
                for s in group_students:
                    existing_membership[s.id] = group.id
                created += 1
                grouped_students += len(group_students)

        return Response({
            'groups_created': created,
            'groups_updated': updated,
            'students_grouped': grouped_students,
            'detail': f'{created} sibling group(s) created, {updated} group(s) updated.',
        })


class SiblingGroupDetailView(APIView):
    """GET: one group's members. PATCH: add/remove members
    {add: [...], remove: [...]}. DELETE: delete the whole group."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, group_id):
        from apps.masters.models import Student, SiblingGroup, SiblingMember

        try:
            group = SiblingGroup.objects.get(id=group_id)
        except SiblingGroup.DoesNotExist:
            return Response({'detail': 'Sibling group not found.'}, status=status.HTTP_404_NOT_FOUND)

        members = SiblingMember.objects.filter(group=group).select_related('group')
        students = {s.id: s for s in Student.objects.filter(id__in=[m.stu_id for m in members])}
        rows = [_serialize_sibling_row(m, students[m.stu_id]) for m in members if m.stu_id in students]
        return Response({'group_id': group.id, 'group_code': group.group_code, 'members': rows})

    def patch(self, request, group_id):
        from apps.masters.models import Student, SiblingGroup, SiblingMember

        try:
            group = SiblingGroup.objects.get(id=group_id)
        except SiblingGroup.DoesNotExist:
            return Response({'detail': 'Sibling group not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            add_ids = [int(x) for x in request.data.get('add', [])]
            remove_ids = [int(x) for x in request.data.get('remove', [])]
        except (TypeError, ValueError):
            return Response({'detail': 'Invalid student id.'}, status=status.HTTP_400_BAD_REQUEST)

        if add_ids:
            conflicting = list(SiblingMember.objects.filter(stu_id__in=add_ids).exclude(group=group))
            if conflicting:
                return Response({'detail': 'One or more students already belong to a different sibling group.'}, status=status.HTTP_400_BAD_REQUEST)
            existing_in_group = set(SiblingMember.objects.filter(group=group).values_list('stu_id', flat=True))
            new_ids = [sid for sid in add_ids if sid not in existing_in_group]
            valid_ids = set(Student.objects.filter(id__in=new_ids).values_list('id', flat=True))
            missing = set(new_ids) - valid_ids
            if missing:
                return Response({'detail': f'Student id(s) {sorted(missing)} not found.'}, status=status.HTTP_400_BAD_REQUEST)
            SiblingMember.objects.bulk_create([
                SiblingMember(group=group, stu_id=sid, added_by=request.user.id) for sid in new_ids
            ])

        if remove_ids:
            SiblingMember.objects.filter(group=group, stu_id__in=remove_ids).delete()

        group.save(update_fields=['updated_at'])

        remaining = SiblingMember.objects.filter(group=group).count()
        if remaining < 2:
            # A sibling group needs 2+ members to be meaningful — dissolve
            # rather than leave an orphan "group of one" behind.
            group.delete()
            return Response({'detail': 'Group dissolved — fewer than 2 members remain.', 'dissolved': True})

        return Response({'detail': 'Sibling group updated.', 'total_siblings': remaining})

    def delete(self, request, group_id):
        from apps.masters.models import SiblingGroup

        deleted, _ = SiblingGroup.objects.filter(id=group_id).delete()
        if not deleted:
            return Response({'detail': 'Sibling group not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'detail': 'Sibling group deleted.'})


class ChangeSectionView(APIView):
    """Change Section utility — list students in a class+section, then
    bulk-move selected students to a different section (same class).

    class_id/sec_id are real FKs now, so this no longer needs the old
    dual-mode "id-or-legacy-text" matching shims — plain equality filters."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        class_id = request.query_params.get('class_id')
        section_id = request.query_params.get('section_id')
        if not class_id or not section_id:
            return Response({'detail': 'class_id and section_id are required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        students = Student.objects.filter(is_shown='YES', class_id=class_id, sec_id=section_id)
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

        class_id = request.data.get('class_id')
        from_section_id = request.data.get('from_section_id')
        to_section_id = request.data.get('to_section_id')
        student_ids = request.data.get('student_ids')  # optional list

        if not class_id or not from_section_id or not to_section_id:
            return Response({'detail': 'class_id, from_section_id, and to_section_id are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if str(from_section_id) == str(to_section_id):
            return Response({'detail': 'to_section_id must be different from from_section_id.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        qs = Student.objects.filter(is_shown='YES', class_id=class_id, sec_id=from_section_id)
        if session:
            qs = qs.filter(session=session)
        if student_ids:
            qs = qs.filter(id__in=student_ids)

        count = qs.update(sec_id=to_section_id)
        return Response({'detail': f'{count} student(s) moved to the new section.', 'count': count})


class PromoteStudentsView(APIView):
    """Students tab of Promote Student — list students in a source
    class(+section), then bulk-move ('clone') them into a target class via
    the Clone button. Updates Student.class_id in place; doesn't touch
    fee structure (handled separately, e.g. via Complete Detail's
    class-change flow, if that's needed for promoted students)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        class_id = request.query_params.get('class_id')
        if not class_id:
            return Response({'detail': 'class_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        students = Student.objects.filter(is_shown='YES', class_id=class_id)
        if session:
            students = students.filter(session=session)
        section_id = request.query_params.get('section_id')
        if section_id:
            students = students.filter(sec_id=section_id)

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

        class_id = request.data.get('class_id')
        target_class_id = request.data.get('target_class_id')
        section_id = request.data.get('section_id')
        target_section_id = request.data.get('target_section_id')

        if not class_id or not target_class_id:
            return Response({'detail': 'class_id and target_class_id are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if str(class_id) == str(target_class_id) and str(section_id or '') == str(target_section_id or ''):
            return Response({'detail': 'Target class/section must be different from the source.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        students = Student.objects.filter(is_shown='YES', class_id=class_id)
        if session:
            students = students.filter(session=session)
        if section_id:
            students = students.filter(sec_id=section_id)

        update_fields = {'class_id': target_class_id}
        if target_section_id:
            update_fields['sec_id'] = target_section_id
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
        students = Student.objects.filter(is_shown='YES')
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
                # Raw ids too — display-only class_name/section above can't be
                # written back as a class_id/sec_id FK on whatever record this
                # search result feeds into (e.g. Half Day / Short Leave).
                'class_id': s.class_id_id,
                'section_id': s.sec_id_id,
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
        students = Student.objects.filter(is_shown='YES')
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
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])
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
        from apps.fees.models import StudentFeeDetail

        params = request.query_params
        if not params.get('class_id'):
            return Response({'detail': 'class_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = params.get('session') or current_session_year()
        students = Student.objects.filter(is_shown='YES', class_id=params['class_id']).select_related('blood_group', 'house')
        if session:
            students = students.filter(session=session)
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])

        students = list(students.order_by('roll_no', 'student_name')[:500])
        student_ids = [s.id for s in students]
        transport_map = {
            d.stu_id: d for d in
            StudentFeeDetail.objects.filter(stu_id__in=student_ids, is_transport='YES').select_related('route', 'bus_stop', 'route__vehicle')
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
                'blood_group': s.blood_group.name if s.blood_group_id else '',
                'house': s.house.house_name if s.house_id else '',
                'father_name': s.father_name,
                'mother_name': s.mother_name,
                'father_mobile': s.father_mobile,
                'photo': (request_scheme + s.photo.url) if s.photo else None,
                'route_name': t.route.name if (t and t.route_id) else '',
                'stop_name': t.bus_stop.name if (t and t.bus_stop_id) else '',
                'vehicle_no': t.route.vehicle.bus_no if (t and t.route_id and t.route.vehicle_id) else '',
            })
        return Response(results)


class IDCardGenerateView(APIView):
    """ID Card — persist that a card was generated for each selected
    student (was previously sessionStorage-only, see IDCard.jsx's
    handlePrint). One row per (student, session) — printing again just
    refreshes it rather than creating duplicates.
    Body: { student_ids: [...] }"""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        from apps.masters.models import Student

        student_ids = request.data.get('student_ids') or []
        if not student_ids:
            return Response({'detail': 'student_ids is required.'}, status=status.HTTP_400_BAD_REQUEST)

        students = Student.objects.filter(id__in=student_ids)
        count = 0
        for student in students:
            IDCard.objects.update_or_create(
                stu_id=student.id, session=student.session,
                defaults={
                    'admission_no': student.admission_no, 'student_name': student.student_name,
                    'class_id_id': student.class_id_id, 'sec_id_id': student.sec_id_id,
                    'generated_by': request.user.id,
                },
            )
            count += 1

        from utils.activity import log_activity
        log_activity(
            request, action='create', module='Fee', sub_module='ID Card',
            description=f"Generated {count} ID card(s)",
        )

        return Response({'detail': f'{count} ID card(s) saved.', 'count': count}, status=status.HTTP_201_CREATED)


class MyIDCardsView(APIView):
    """Student App: the logged-in student's own ID card, if one has been
    generated for them — same fields StudentIdCardListView gives staff
    (photo/DOB/blood group/parent contact/transport), joined live here too
    so it never goes stale. stu_id is taken from the token, never a param."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.masters.models import Student, SchoolMaster
        from apps.fees.models import StudentFeeDetail

        card = IDCard.objects.filter(stu_id=request.user.student_id).order_by('-created_at').first()
        if card is None:
            return Response({'card': None, 'school': None})

        student = Student.objects.filter(id=card.stu_id).first()
        if student is None:
            return Response({'card': None, 'school': None})

        resolved_class, resolved_section = resolve_student_class_section(student)
        transport = StudentFeeDetail.objects.filter(
            stu_id=student.id, is_transport='YES'
        ).select_related('route', 'bus_stop', 'route__vehicle').first()

        request_scheme = request.build_absolute_uri('/')[:-1]
        card_data = {
            'admission_no': student.admission_no, 'roll_no': student.roll_no,
            'student_name': student.student_name, 'class_name': resolved_class, 'section': resolved_section,
            'session': student.session, 'date_of_birth': student.date_of_birth, 'gender': student.gender,
            'blood_group': student.blood_group.name if student.blood_group_id else '',
            'house': student.house.house_name if student.house_id else '',
            'father_name': student.father_name, 'mother_name': student.mother_name,
            'father_mobile': student.father_mobile,
            'photo': (request_scheme + student.photo.url) if student.photo else None,
            'route_name': transport.route.name if (transport and transport.route_id) else '',
            'stop_name': transport.bus_stop.name if (transport and transport.bus_stop_id) else '',
            'vehicle_no': transport.route.vehicle.bus_no if (transport and transport.route_id and transport.route.vehicle_id) else '',
            'generated_at': card.created_at,
        }

        school = SchoolMaster.objects.filter(id=1).first()
        school_data = None
        if school:
            school_data = {
                'name': school.school_name, 'address': school.address, 'phone': school.phone,
                'logo': (request_scheme + school.logo.url) if school.logo else None,
            }

        return Response({'card': card_data, 'school': school_data})


class MyClassmatesView(APIView):
    """Student App: every other active student in the logged-in student's
    own class + section + session — a directory-style "Classmates" list
    (photo, name, roll no, admission no). Read-only, scoped from the token,
    not a query param."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.masters.models import Student

        me = Student.objects.filter(id=request.user.student_id).first()
        if me is None:
            return Response({'detail': 'Student record not found.'}, status=status.HTTP_404_NOT_FOUND)

        classmates = Student.objects.filter(
            is_shown='YES', class_id=me.class_id_id, sec_id=me.sec_id_id, session=me.session,
        ).order_by('roll_no', 'student_name')

        resolved_class, resolved_section = resolve_student_class_section(me)
        request_scheme = request.build_absolute_uri('/')[:-1]
        results = [{
            'id': s.id, 'admission_no': s.admission_no, 'roll_no': s.roll_no,
            'student_name': s.student_name, 'gender': s.gender,
            'photo': (request_scheme + s.photo.url) if s.photo else None,
            'is_me': s.id == me.id,
        } for s in classmates]

        return Response({'class_name': resolved_class, 'section': resolved_section, 'classmates': results})


class MyTransportView(APIView):
    """Student App: the logged-in student's own active transport assignment
    — route, stop, timings, monthly fee, and the vehicle/driver contact.
    `transport: null` if Apply Transport was never used for this student."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.fees.models import StudentFeeDetail

        t = StudentFeeDetail.objects.filter(
            stu_id=request.user.student_id, is_transport='YES',
        ).select_related('route', 'bus_stop', 'route__vehicle').first()

        if t is None or not t.route_id or not t.bus_stop_id:
            return Response({'transport': None})

        vehicle = t.route.vehicle
        return Response({'transport': {
            'route_name': t.route.name, 'route_code': t.route.code,
            'stop_name': t.bus_stop.name, 'monthly_fee': float(t.bus_stop.monthly_fee),
            'pickup_time': t.bus_stop.pickup_time, 'drop_time': t.bus_stop.drop_time,
            'start_date': None,
            'vehicle_no': vehicle.bus_no if vehicle else '',
            'vehicle_type': vehicle.get_vehicle_type_display() if vehicle else '',
            'driver_name': vehicle.driver_name if vehicle else '',
            'driver_phone': vehicle.driver_phone if vehicle else '',
        }})


class MyTeachersView(APIView):
    """Student App: this student's Class Teacher (matched via
    StaffProxy.class_assigned/section_assigned — same assignment the
    Teacher App's Defaulter List/Marks Feeding/etc. are scoped by) plus the
    full active teaching-staff directory."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.masters.models import Student
        from .models import StaffProxy

        me = Student.objects.filter(id=request.user.student_id).first()
        if me is None:
            return Response({'detail': 'Student record not found.'}, status=status.HTTP_404_NOT_FOUND)

        class_id = me.class_id_id
        section_id = me.sec_id_id

        request_scheme = request.build_absolute_uri('/')[:-1]

        def serialize(s):
            return {
                'id': s.id, 'employee_id': s.employee_id,
                'name': f'{s.first_name} {s.last_name}'.strip(),
                'phone': s.phone, 'email': s.email,
                'department': s.department.name if s.department else '',
                'designation': s.designation.name if s.designation else '',
                'photo': (request_scheme + s.photo.url) if s.photo else None,
            }

        class_teacher = None
        if class_id is not None:
            candidates = StaffProxy.objects.filter(
                status='active', class_assigned_id=class_id,
            ).select_related('department', 'designation', 'section_assigned')
            for s in candidates:
                if s.section_assigned_id and s.section_assigned.section_master_id == section_id:
                    class_teacher = serialize(s)
                    break

        all_teachers = [
            serialize(s) for s in StaffProxy.objects.filter(
                status='active', staff_type='teaching',
            ).select_related('department', 'designation').order_by('first_name')
        ]

        return Response({'class_teacher': class_teacher, 'all_teachers': all_teachers})


class AdmitCardTestsView(APIView):
    """Admit Card — Step 3 dropdown: tests scheduled for the chosen class +
    section (reads admin-panel's Test Schedule master via TestScheduleProxy,
    an unmanaged mirror of the same tenant DB's test_schedules table)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from .models import TestScheduleProxy

        params = request.query_params
        class_id = params.get('class_id')
        section_id = params.get('section_id')
        if not (class_id and section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = params.get('session') or current_session_year()
        qs = TestScheduleProxy.objects.filter(class_ref_id=class_id, section_id=section_id)
        if session:
            qs = qs.filter(session=session)

        tests, seen = [], set()
        for sch in qs.select_related('test').order_by('test__display_order', 'test_id'):
            if sch.test_id in seen:
                continue
            seen.add(sch.test_id)
            tests.append({'id': sch.test.id, 'name': sch.test.name, 'code': sch.test.code})
        return Response(tests)


class AdmitCardStudentListView(APIView):
    """Admit Card — Step 4: given class + section (+ optional defaulter
    filter), list every active student the admit card can be generated for.
    defaulter_filter: 'all' (default) | 'with' (only fee defaulters) |
    'without' (only students with zero pending balance)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student, ClassSectionMaster

        params = request.query_params
        class_id = params.get('class_id')
        section_id = params.get('section_id')  # ClassSectionMaster id
        if not (class_id and section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=status.HTTP_400_BAD_REQUEST)

        class_section = (
            ClassSectionMaster.objects.filter(id=section_id, class_master_id=class_id)
            .select_related('section_master').first()
        )
        if class_section is None:
            return Response({'detail': 'Invalid class/section combination.'}, status=status.HTTP_400_BAD_REQUEST)

        session = params.get('session') or current_session_year()
        defaulter_filter = (params.get('defaulter_filter') or 'all').strip().lower()

        students = Student.objects.filter(
            is_shown='YES', class_id=class_id, sec_id=class_section.section_master_id,
        )
        if session:
            students = students.filter(session=session)
        students = list(students.order_by('roll_no', 'student_name')[:500])

        request_scheme = request.build_absolute_uri('/')[:-1]
        results = []
        for s in students:
            if defaulter_filter in ('with', 'without'):
                breakdown = get_student_monthly_breakdown(s)
                is_defaulter = breakdown['total_balance'] > 0
                if defaulter_filter == 'without' and is_defaulter:
                    continue
                if defaulter_filter == 'with' and not is_defaulter:
                    continue

            resolved_class, resolved_section = resolve_student_class_section(s)
            results.append({
                'id': s.id,
                'admission_no': s.admission_no,
                'roll_no': s.roll_no,
                'student_name': s.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'session': s.session,
                'group': s.group,
                'branch': s.branch,
                'shift': s.shift,
                'photo': (request_scheme + s.photo.url) if s.photo else None,
            })
        return Response(results)


class AdmitCardDateSheetView(APIView):
    """Admit Card — datesheet (exam schedule) for the chosen class + section
    + test, sourced from admin-panel's Date Sheet master (DateSheetProxy, an
    unmanaged mirror of the same tenant DB's date_sheets table). Matched by
    display-name text since that table has no FK to Test/ClassMaster/
    SectionMaster — a blank section_name row applies to every section."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from .models import DateSheetProxy
        from apps.masters.models import ClassMaster, ClassSectionMaster

        params = request.query_params
        class_id = params.get('class_id')
        section_id = params.get('section_id')
        test_name = (params.get('test_name') or '').strip()
        if not (class_id and section_id and test_name):
            return Response({'detail': 'class_id, section_id and test_name are required.'}, status=status.HTTP_400_BAD_REQUEST)

        class_master = ClassMaster.objects.filter(id=class_id).first()
        class_section = ClassSectionMaster.objects.filter(id=section_id).select_related('section_master').first()
        if not (class_master and class_section):
            return Response({'detail': 'Invalid class/section.'}, status=status.HTTP_400_BAD_REQUEST)

        session = params.get('session') or current_session_year()
        qs = DateSheetProxy.objects.filter(
            class_name__iexact=class_master.class_name,
            test__iexact=test_name,
        ).filter(Q(section_name='') | Q(section_name__iexact=class_section.section_master.section))
        if session:
            qs = qs.filter(Q(session=session) | Q(session=''))

        rows = [
            {'subject': r.subject, 'exam_date': r.exam_date, 'syllabus': r.syllabus}
            for r in qs.order_by('exam_date', 'id')
        ]
        return Response(rows)


class AdmitCardGenerateView(APIView):
    """Admit Card — Step 5: persist what the wizard just generated, one
    AdmitCard row per selected student, so it isn't only reachable through
    the browser's sessionStorage print view (see AdmitCard.jsx handleGenerate).
    Body: { student_ids: [...], test_name, datesheet: [...] }"""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        from apps.masters.models import Student

        student_ids = request.data.get('student_ids') or []
        test_name = request.data.get('test_name', '')
        datesheet = request.data.get('datesheet') or []
        if not student_ids:
            return Response({'detail': 'student_ids is required.'}, status=status.HTTP_400_BAD_REQUEST)

        students = Student.objects.filter(id__in=student_ids)
        created = []
        for student in students:
            created.append(AdmitCard(
                stu_id=student.id,
                admission_no=student.admission_no,
                student_name=student.student_name,
                class_id_id=student.class_id_id,
                sec_id_id=student.sec_id_id,
                session=student.session,
                test_name=test_name,
                datesheet=datesheet,
                generated_by=request.user.id,
            ))
        AdmitCard.objects.bulk_create(created)

        from utils.activity import log_activity
        log_activity(
            request, action='create', module='Fee', sub_module='Admit Card',
            description=f"Generated {len(created)} admit card(s) for {test_name or 'test'}",
        )

        return Response({'detail': f'{len(created)} admit card(s) saved.', 'count': len(created)}, status=status.HTTP_201_CREATED)


class AdmitCardListView(APIView):
    """GET a student's previously generated admit cards — ?stu_id=<id>."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        stu_id = request.query_params.get('stu_id')
        if not stu_id:
            return Response({'detail': 'stu_id is required.'}, status=status.HTTP_400_BAD_REQUEST)
        qs = AdmitCard.objects.filter(stu_id=stu_id)
        return Response(AdmitCardSerializer(qs, many=True).data)


class MyAdmitCardsView(APIView):
    """Student App: view-only list of the logged-in student's own admit
    cards — same AdmitCard rows the fee panel's Admit Card wizard writes to
    when staff click Generate (AdmitCardGenerateView above). stu_id is taken
    from the authenticated student's own token, never a query param, so a
    student can only ever see their own cards.

    AdmitCard itself only snapshots identity/test/datesheet (see the model) —
    roll_no/group/branch/shift/photo and the school header aren't stored per
    card, so they're joined in live here from Student/SchoolMaster to match
    what the fee panel's own admit card print actually shows."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.masters.models import Student, SchoolMaster

        qs = AdmitCard.objects.filter(stu_id=request.user.student_id)
        cards = AdmitCardSerializer(qs, many=True).data

        request_scheme = request.build_absolute_uri('/')[:-1]
        student = Student.objects.filter(id=request.user.student_id).first()
        if student:
            extra = {
                'roll_no': student.roll_no,
                'group': student.group,
                'branch': student.branch,
                'shift': student.shift,
                'photo': (request_scheme + student.photo.url) if student.photo else None,
            }
            for c in cards:
                c.update(extra)

        school = SchoolMaster.objects.filter(id=1).first()
        school_data = None
        if school:
            school_data = {
                'name': school.school_name,
                'address': school.address,
                'logo': (request_scheme + school.logo.url) if school.logo else None,
            }

        return Response({'cards': cards, 'school': school_data})


class StudentFeeSummaryView(APIView):
    """Student App: the logged-in student's own fee summary — same head-wise
    month breakdown StudentProfileView gives staff, but scoped to the
    student's own record only (student_id from the token, never a param).
    Backs the app's Pay Fee screen: show what's due, then start a Razorpay
    order via RazorpayCreateOrderView for the selected month(s)."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.masters.models import Student

        student = Student.objects.filter(id=request.user.student_id).first()
        if student is None:
            return Response({'detail': 'Student record not found.'}, status=status.HTTP_404_NOT_FOUND)

        breakdown = get_student_monthly_breakdown(student)
        return Response({
            'fee_structure': breakdown['fee_structure'],
            'has_fee_structure': len(breakdown['fee_structure']) > 0,
            'total_due': breakdown['total_due'],
            'total_discount': breakdown['total_discount'],
            'total_paid': breakdown['total_paid'],
            'total_balance': breakdown['total_balance'],
            'session': student.session,
        })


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
        'admission_date', 'is_shown', 'tc_issue', 'house', 'blood_group',
        'group', 'branch', 'shift',
    ]
    # Fields that can be edited via PATCH
    EDITABLE_FIELDS = {
        'roll_no', 'student_name', 'father_name', 'mother_name',
        'date_of_birth', 'gender', 'father_mobile', 'mother_mobile',
        'father_email', 'mother_email', 'type',
        'admission_date', 'is_shown', 'tc_issue', 'house', 'blood_group',
        'group', 'branch', 'shift',
    }
    # house/blood_group are now FK columns (HouseMaster/BloodGroupMaster ids)
    # — PATCH values for these must be written via the _id accessor, not
    # assigned directly to the descriptor (which requires a model instance).
    FK_EDITABLE_FIELDS = {'house', 'blood_group'}

    # Public field identifiers (used in `fields=`, ALLOWED_FIELDS, and the
    # response row keys) are kept as class_name/section for frontend
    # compatibility, even though they now query the real class_id/sec_id FK
    # columns — this table maps one to the other. house/blood_group are also
    # now FK columns, but `.values('house')`/`.values('blood_group')` already
    # return the raw id under that same key name, so no mapping is needed
    # for them here.
    FIELD_TO_DB_COLUMN = {'class_name': 'class_id', 'section': 'sec_id'}

    def get(self, request):
        from apps.masters.models import Student, ClassMaster, SectionMaster

        params        = request.query_params
        session       = params.get('session') or current_session_year()
        class_id      = params.get('class_id', '').strip()
        section_id    = params.get('section_id', '').strip()
        is_shown_filter = params.get('is_shown', 'YES').strip()
        search        = params.get('search', '').strip()
        fields_param  = params.get('fields', '')

        requested = [f for f in fields_param.split(',') if f.strip() in self.ALLOWED_FIELDS]
        if not requested:
            requested = ['admission_no', 'student_name', 'class_name', 'section']
        if 'id' not in requested:
            requested = ['id'] + requested

        qs = Student.objects.filter(session=session)
        if class_id:
            qs = qs.filter(class_id=class_id)
        if section_id:
            qs = qs.filter(sec_id=section_id)
        if is_shown_filter:
            qs = qs.filter(is_shown=is_shown_filter)
        if search:
            qs = qs.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        db_fields = [self.FIELD_TO_DB_COLUMN.get(f, f) for f in requested]
        data = list(qs.values(*db_fields).order_by('student_name')[:2000])

        # Resolve class_id/sec_id -> display names, and rename those two keys
        # back to the public class_name/section names in each row dict.
        # house/blood_group stay as raw ids (like class_id/sec_id do
        # internally) since they're editable fields — the frontend resolves
        # id -> display name itself (it already loads HouseMaster/
        # BloodGroupMaster for the edit dropdowns) so the edit control can
        # keep working with the same id it displays.
        if data:
            class_map   = {c.id: c.class_name for c in ClassMaster.objects.all()}
            section_map = {s.id: s.section    for s in SectionMaster.objects.all()}
            for row in data:
                if 'class_id' in row:
                    row['class_name'] = class_map.get(row.pop('class_id'), '')
                if 'sec_id' in row:
                    row['section'] = section_map.get(row.pop('sec_id'), '')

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
        update_fields = []
        for k, v in updates.items():
            if k in self.FK_EDITABLE_FIELDS:
                setattr(student, f'{k}_id', v or None)
                update_fields.append(f'{k}_id')
            else:
                setattr(student, k, v)
                update_fields.append(k)
        student.save(update_fields=update_fields)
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


def resolve_student_class_section(student):
    """Display-ready (class_name, section_name) for a student.

    class_id/sec_id are real ForeignKeys now (previously a duck-typed
    CharField that held either a ClassMaster/SectionMaster id-as-string or
    legacy display text, resolved via a pair of dual-mode lookup helpers —
    removed in this change along with the ambiguity they existed to paper
    over). Kept as a function, not inlined at each of its ~50 call sites,
    since every caller wants the exact same (class_name, section_name) pair
    and this keeps them all working unchanged."""
    return (student.class_id.class_name, student.sec_id.section)


def get_class_fee_amounts(class_master, session, type='new'):
    """Ordered per-head fee rows for a class+session — this order IS the
    head_number convention used throughout (head_number = 1-based position
    in this list), matching how ApproveAdmissionView originally populated
    StudentFeeDetail.

    FeeAmount now stores one row per class+type+session in wide format
    (head1_apr..head20_mar, matching StudentFeeDetail's convention) rather
    than one row per head. This unpacks that wide row into the ordered
    list-of-per-head-pseudo-rows shape the rest of this module already
    expects (`.head_name` + full month-name attributes), positioned
    against that session's Fee Heads (FeeHead) — a head slot with no name
    configured there is skipped, so removing a head from Fee Heads doesn't
    leave a phantom entry behind.

    `type` is normalized to FeeAmount's upper-case convention ('OLD'/'NEW')
    regardless of case — callers pass Student.type/AdmissionQuery.type
    ('old'/'new', lowercase) straight through without needing to know that
    FeeAmount stores it differently."""
    if not class_master:
        return []
    fee_row = FeeAmount.objects.filter(class_id=class_master.id, session=session, type=normalize_fee_type(type)).first()
    if not fee_row:
        return []
    fee_head = FeeHead.objects.filter(session=session).first()
    if not fee_head:
        return []
    result = []
    for i in range(1, 21):
        name = getattr(fee_head, f'head{i}')
        if not name:
            continue
        result.append(SimpleNamespace(
            head_name=name,
            april=getattr(fee_row, f'head{i}_apr'),
            may=getattr(fee_row, f'head{i}_may'),
            june=getattr(fee_row, f'head{i}_jun'),
            july=getattr(fee_row, f'head{i}_jul'),
            august=getattr(fee_row, f'head{i}_aug'),
            september=getattr(fee_row, f'head{i}_sep'),
            october=getattr(fee_row, f'head{i}_oct'),
            november=getattr(fee_row, f'head{i}_nov'),
            december=getattr(fee_row, f'head{i}_dec'),
            january=getattr(fee_row, f'head{i}_jan'),
            february=getattr(fee_row, f'head{i}_feb'),
            march=getattr(fee_row, f'head{i}_mar'),
        ))
        if len(result) == 20:
            break
    return result


TRANSPORT_HEAD_NUMBER = -1  # sentinel head_number for the dedicated tp_{month} columns


def head_number_to_name(head_no):
    """Numeric head_number (idx, or TRANSPORT_HEAD_NUMBER) -> the string key
    StudentFeeHeadMonthDiscount.head_name stores ('head1'..'head20', or
    'transport')."""
    return 'transport' if int(head_no) == TRANSPORT_HEAD_NUMBER else f'head{head_no}'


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
    class_master = student.class_id
    fee_amounts = get_class_fee_amounts(class_master, student.session)
    detail = StudentFeeDetail.objects.filter(stu_id=student.id, session=student.session).first()

    # Keyed by (head_name string, month) — StudentFeeHeadMonthDiscount.head_name
    # is 'head1'..'head20' or 'transport'; translated to/from the numeric
    # head_number (idx / TRANSPORT_HEAD_NUMBER) used elsewhere in this function.
    discount_map = {
        (d.head_name, d.month): float(d.discount_amount)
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
            discount = discount_map.get((f'head{idx}', m), 0.0)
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
        discount = discount_map.get(('transport', m), 0.0)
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


class ReapplyFeeStructureView(APIView):
    """Re-apply the student's CLASS fee structure to their StudentFeeDetail
    head columns (head1_apr..head20_mar), and wipe all of that student's
    per-month discounts — EXCEPT transport. Transport dues (tp_ columns) and
    transport discounts are left completely untouched (fee_data never contains
    tp_ keys, and the discount delete excludes head_name='transport')."""
    permission_classes = [IsSchoolStaff]

    MONTHS_MAP = {
        'april': 'apr', 'may': 'may', 'june': 'jun', 'july': 'jul',
        'august': 'aug', 'september': 'sep', 'october': 'oct', 'november': 'nov',
        'december': 'dec', 'january': 'jan', 'february': 'feb', 'march': 'mar',
    }

    def _resolve_fee_amounts(self, student):
        # Same 3-step fallback as the apply_fee_structure command.
        if student.class_id_id is None:
            return []
        r = get_class_fee_amounts(student.class_id, student.session, type=student.type)
        if r:
            return r
        latest = FeeAmount.objects.filter(class_id=student.class_id_id, type=normalize_fee_type(student.type)).order_by('-session').first()
        if latest:
            r = get_class_fee_amounts(student.class_id, latest.session, type=student.type)
            if r:
                return r
        latest = FeeAmount.objects.filter(class_id=student.class_id_id).order_by('-session').first()
        if latest:
            r = get_class_fee_amounts(student.class_id, latest.session, type=latest.type)
            if r:
                return r
        return []

    def post(self, request, student_id):
        from decimal import Decimal
        from django.db import transaction
        from apps.masters.models import Student

        student = Student.objects.filter(id=student_id).first()
        if student is None:
            return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        fee_amounts = self._resolve_fee_amounts(student)
        if not fee_amounts:
            return Response({'detail': "No fee structure is configured for this student's class."},
                            status=status.HTTP_400_BAD_REQUEST)

        # Zero every head slot first, then fill from the class structure. tp_
        # (transport) columns are never keyed here, so they survive untouched.
        fee_data = {
            f'head{h}_{ab}': Decimal('0')
            for h in range(1, 21) for ab in self.MONTHS_MAP.values()
        }
        for head_no, fee in enumerate(fee_amounts[:20], start=1):
            for month_full, ab in self.MONTHS_MAP.items():
                fee_data[f'head{head_no}_{ab}'] = getattr(fee, month_full, 0) or Decimal('0')

        with transaction.atomic():
            StudentFeeDetail.objects.update_or_create(
                stu_id=student.id, defaults={'session': student.session, **fee_data},
            )
            # Wipe ALL discounts for this student (transport discount included).
            # Transport DUES (tp_ columns) are untouched — fee_data has no tp_ keys.
            deleted, _ = StudentFeeHeadMonthDiscount.objects.filter(stu_id=student.id).delete()

        return Response({
            'detail': f'Class fee structure re-applied · {deleted} discount(s) removed · transport fee unchanged.',
            'discounts_deleted': deleted,
        })


class StudentProfileView(APIView):
    """Get complete student profile with the full yearly month-wise fee
    structure (due/discount/paid/balance per head per month) and transport
    status."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, student_id):
        from apps.masters.models import Student
        from apps.fees.models import StudentFeeDetail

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
            'is_shown': student.is_shown,
            'tc_issue': student.tc_issue,
            'username': student.username,
            'password': student.password,
        }

        if student.tc_issue == 'YES':
            from apps.masters.models import TransferCertificate
            tc = TransferCertificate.objects.filter(stu_id=student.id).first()
            profile['tc_issue_date'] = tc.issue_date if tc else None
            profile['tc_reason_for_leaving'] = tc.reason_for_leaving if tc else ''

        breakdown = get_student_monthly_breakdown(student)
        profile['fee_structure'] = breakdown['fee_structure']
        profile['has_fee_structure'] = len(breakdown['fee_structure']) > 0
        profile['total_due'] = breakdown['total_due']
        profile['total_discount'] = breakdown['total_discount']
        profile['total_paid'] = breakdown['total_paid']
        profile['total_balance'] = breakdown['total_balance']

        transport = StudentFeeDetail.objects.filter(
            stu_id=student.id, session=student.session, is_transport='YES'
        ).select_related('route', 'bus_stop', 'vehicle').first()
        profile['transport'] = None
        if transport and transport.route_id and transport.bus_stop_id:
            profile['transport'] = {
                'id': transport.id,
                'route_id': transport.route_id,
                'route_name': transport.route.name,
                'stop_id': transport.bus_stop_id,
                'stop_name': transport.bus_stop.name,
                'vehicle_id': transport.vehicle_id,
                'bus_no': transport.vehicle.bus_no if transport.vehicle_id else '',
                'monthly_fee': float(transport.bus_stop.monthly_fee),
                'start_date': None,
            }

        payment_history = FeePaid.objects.filter(
            stu_id=student.id, session=student.session, type='REGULAR'
        ).order_by('-date', '-created_at')
        profile['payment_history'] = FeePaidSerializer(payment_history, many=True).data

        return Response(profile)


def _generate_student_credentials(student):
    """Random 6-digit numeric username + password, saved on the student
    record. Shared by GenerateStudentCredentialsView (manual button) and
    PayStudentFeeView (auto-generate on a student's first payment). Returns
    (username, password), or (None, None) if a unique username couldn't be
    found in 20 tries."""
    import random
    from apps.masters.models import Student

    for _ in range(20):
        username = str(random.randint(100000, 999999))
        if not Student.objects.filter(username=username).exclude(id=student.id).exists():
            break
    else:
        return None, None

    password = str(random.randint(100000, 999999))
    student.username = username
    student.password = password
    student.save(update_fields=['username', 'password'])
    return username, password


class GenerateStudentCredentialsView(APIView):
    """Generate a random 6-digit numeric username + password for a student's
    portal login and save them on the student record. Stored plain (not
    hashed) — see Student.username/password for why. Re-running this
    overwrites any previously generated credentials."""
    permission_classes = [IsSchoolStaff]

    def post(self, request, student_id):
        from apps.masters.models import Student

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        username, password = _generate_student_credentials(student)
        if username is None:
            return Response({'detail': 'Could not generate a unique username, try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        from utils.activity import log_activity
        log_activity(
            request, action='update', module='Fee', sub_module='Student Portal Credentials',
            description=f"Generated portal login credentials for {student.student_name} ({student.admission_no})",
            record_id=student.id, record_name=student.student_name,
        )

        return Response({'username': username, 'password': password})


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
                    stu_id=student.id, head_name=head_number_to_name(head_no), month=month, session=student.session,
                    defaults={
                        'discount_amount': disc, 'actual_amount': due_lookup.get((head_no, month), 0),
                        'created_by': request.user.id, 'remarks': remarks,
                    },
                )

        # One receipt number for the whole transaction — even though a FeePaid
        # row still exists per month internally (get_student_monthly_breakdown's
        # paid_map keys off month), paying several months in one submit must
        # read back as a single receipt, not one per month.
        rec_no = f"FEE{timezone.now().strftime('%Y%m%d')}{str(uuid.uuid4().int)[:6]}"
        created_payments = []
        for month in sorted(set(per_month_heads) | set(per_month_transport), key=MONTH_COLUMNS.index):
            head_amounts = per_month_heads.get(month, {})
            transport_amt = per_month_transport.get(month, 0)
            month_amount = sum(head_amounts.values()) + transport_amt
            if month_amount <= 0:
                continue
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

        # First payment collected also generates the student's portal login —
        # one less manual step for staff. Only fires once: if credentials
        # already exist they're left untouched (no silent regeneration on
        # every payment).
        new_username, new_password = (None, None)
        if created_payments and not student.username:
            new_username, new_password = _generate_student_credentials(student)

        # ── activity log ────────────────────────────────────────────────
        from utils.activity import log_activity
        log_activity(
            request, action='payment', module='Fee', sub_module='Fee Payment',
            description=f"Collected ₹{total_amount:.2f} from {student.student_name} ({student.admission_no}) "
                        f"for {len(created_payments)} month(s) via {mode}",
            record_id=student.id, record_name=student.student_name,
        )

        return Response({
            'detail': f'Receipt #{rec_no} — {len(created_payments)} month(s), ₹{total_amount:.2f} collected.',
            'receipt_no': rec_no,
            'total_amount': total_amount,
            'payments': FeePaidSerializer(created_payments, many=True).data,
            'username': new_username,
            'password': new_password,
        }, status=status.HTTP_201_CREATED)


class PaymentReceiptDetailView(APIView):
    """A receipt is every FeePaid row sharing one rec_no — one row per month,
    all created together in a single Pay Fee submission (see
    PayStudentFeeView, which already gives them all the same rec_no).
    Reassembles them into one printable document: student info, one line per
    (month, head) actually paid, and the total.

    NOT the same thing as FeeReceiptDetailView above (that's the older,
    separate FeeReceipt/FeeReceiptItem model used by PayFeeView — a distinct
    system this doesn't touch).

    Callable by staff (any receipt, e.g. reprinting from Fee Transaction) or
    by the student who owns it — checked below, since knowing a rec_no alone
    doesn't prove whose receipt it is."""
    permission_classes = [IsSchoolStaff | IsStudent]

    def get(self, request, rec_no):
        from apps.masters.models import Student, SchoolMaster

        payments = list(FeePaid.objects.filter(rec_no=rec_no, type='REGULAR').order_by('month'))
        if not payments:
            return Response({'detail': 'Receipt not found.'}, status=status.HTTP_404_NOT_FOUND)

        stu_id = payments[0].stu_id
        if getattr(request.user, 'is_student', False) and stu_id != request.user.student_id:
            return Response({'detail': 'Receipt not found.'}, status=status.HTTP_404_NOT_FOUND)

        student = Student.objects.filter(id=stu_id).first()
        if student is None:
            return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        resolved_class, resolved_section = resolve_student_class_section(student)
        breakdown = get_student_monthly_breakdown(student)
        head_name_by_number = {h['head_number']: h['head_name'] for h in breakdown['fee_structure']}

        lines = []
        total = 0.0
        for p in payments:
            for n in range(1, 21):
                amt = getattr(p, f'head{n}', None)
                if amt is None or float(amt) <= 0:
                    continue
                lines.append({
                    'month': p.month, 'month_name': MONTH_NAME_MAP.get(p.month, p.month),
                    'head_name': head_name_by_number.get(n, f'Head {n}'), 'amount': float(amt),
                })
                total += float(amt)
            if p.transport_amount:
                lines.append({
                    'month': p.month, 'month_name': MONTH_NAME_MAP.get(p.month, p.month),
                    'head_name': 'Transport', 'amount': float(p.transport_amount),
                })
                total += float(p.transport_amount)

        request_scheme = request.build_absolute_uri('/')[:-1]
        school = SchoolMaster.objects.filter(id=1).first()
        school_data = None
        if school:
            school_data = {
                'name': school.school_name, 'address': school.address,
                'logo': (request_scheme + school.logo.url) if school.logo else None,
            }

        first = payments[0]
        return Response({
            'rec_no': rec_no,
            'date': first.date, 'mode': first.mode,
            'trans_id': first.trans_id, 'remarks': first.remarks,
            'admission_no': student.admission_no, 'student_name': student.student_name,
            'class_name': resolved_class, 'section': resolved_section, 'session': student.session,
            'lines': lines, 'total_amount': round(total, 2),
            'school': school_data,
        })


class MyReceiptsView(APIView):
    """Student App: the logged-in student's own receipt list — one row per
    rec_no (a receipt), summed from the FeePaid rows sharing it. Tap through
    to FeeReceiptDetailView for the full line-item breakdown to print."""
    permission_classes = [IsStudent]

    def get(self, request):
        payments = FeePaid.objects.filter(
            stu_id=request.user.student_id, type='REGULAR',
        ).order_by('-date', '-created_at')

        groups, order = {}, []
        for p in payments:
            if p.rec_no not in groups:
                groups[p.rec_no] = {'rec_no': p.rec_no, 'date': p.date, 'mode': p.mode, 'months': [], 'amount': 0.0}
                order.append(p.rec_no)
            g = groups[p.rec_no]
            g['months'].append(p.month)
            g['amount'] += float(p.amount)

        return Response([groups[r] for r in order])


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

        new_class_id = request.data.get('class_id')
        class_changed = new_class_id is not None and str(new_class_id) != str(student.class_id_id)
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
        class_master = student.class_id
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
        return qs.order_by('head_name', 'month')

    def post(self, request):
        from apps.masters.models import Student
        from .models import DiscountApprovalRequest

        student_id = request.data.get('student_id')
        rows = request.data.get('discounts', [])
        mode = request.data.get('mode', 'direct')  # 'direct' | 'approval'
        if not student_id or not rows:
            return Response({'detail': 'student_id and discounts are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        breakdown = get_student_monthly_breakdown(student)
        if not breakdown['fee_structure']:
            return Response({'detail': 'This student has no fee structure assigned — discounts cannot be applied.'}, status=status.HTTP_400_BAD_REQUEST)

        due_lookup = {}
        paid_lookup = {}
        head_name_by_number = {}
        for head in breakdown['fee_structure']:
            head_name_by_number[head['head_number']] = head['head_name']
            for m in head['months']:
                due_lookup[(head['head_number'], m['month'])] = m['due']
                paid_lookup[(head['head_number'], m['month'])] = m['paid']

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
            # This save UPSERTS the discount for (head_no, month) — it replaces
            # whatever was saved before, not adds to it. So the cap is due minus
            # what's actually been paid (real money already collected), not the
            # current balance — the balance has that same row's OLD discount
            # baked in, which would double-count it and reject valid updates
            # (e.g. raising an existing discount from ₹50 to ₹100 on a ₹122 due).
            due = due_lookup.get((head_no, month), 0)
            paid = paid_lookup.get((head_no, month), 0)
            max_allowed = max(0, due - paid)
            if disc > max_allowed + 0.01:
                name = head_name_by_number.get(head_no, f'head{head_no}')
                errors.append(f"{name} ({MONTH_NAME_MAP[month]}): discount ₹{disc:.2f} exceeds fee amount due ₹{max_allowed:.2f}")
                continue
            saved.append((head_no, month, disc, row.get('remarks', '')))

        if errors:
            return Response({'detail': 'Validation failed', 'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

        if mode == 'approval':
            request_rows = [
                {
                    'head_number': head_no, 'head_name': head_name_by_number.get(head_no, f'head{head_no}'),
                    'month': month, 'month_name': MONTH_NAME_MAP[month],
                    'discount_amount': disc, 'due': due_lookup.get((head_no, month), 0),
                }
                for head_no, month, disc, _remarks in saved
            ]
            approval = DiscountApprovalRequest.objects.create(
                stu_id=student.id,
                student_name=student.student_name,
                admission_no=student.admission_no,
                class_id_id=student.class_id_id,
                sec_id_id=student.sec_id_id,
                session=student.session,
                category_id=request.data.get('category_id') or None,
                category_name=request.data.get('category_name', ''),
                rows=request_rows,
                total_amount=sum(r['discount_amount'] for r in request_rows),
                request_remarks=request.data.get('request_remarks', ''),
                requested_by=request.user.id,
                requested_by_name=getattr(request.user, 'full_name', '') or getattr(request.user, 'email', ''),
            )
            return Response(
                {'mode': 'approval', 'id': approval.id, 'status': approval.status, 'total_amount': float(approval.total_amount)},
                status=status.HTTP_201_CREATED,
            )

        category_name = request.data.get('category_name', '')
        results = []
        for head_no, month, disc, remarks in saved:
            obj, _ = StudentFeeHeadMonthDiscount.objects.update_or_create(
                stu_id=student.id, head_name=head_number_to_name(head_no), month=month, session=student.session,
                defaults={
                    'discount_amount': disc, 'actual_amount': due_lookup.get((head_no, month), 0),
                    'remarks': remarks, 'category_name': category_name, 'created_by': request.user.id,
                },
            )
            results.append(obj)

        return Response(
            {'mode': 'direct', 'results': StudentFeeHeadMonthDiscountSerializer(results, many=True).data},
            status=status.HTTP_201_CREATED
        )


def _serialize_discount_approval(a):
    return {
        'id': a.id,
        'stu_id': a.stu_id,
        'student_name': a.student_name,
        'admission_no': a.admission_no,
        'class_name': a.class_id.class_name if a.class_id_id else None,
        'section': a.sec_id.section if a.sec_id_id else None,
        'session': a.session,
        'category_id': a.category_id,
        'category_name': a.category_name,
        'rows': a.rows,
        'total_amount': float(a.total_amount),
        'request_remarks': a.request_remarks,
        'status': a.status,
        'requested_by': a.requested_by,
        'requested_by_name': a.requested_by_name,
        'reviewed_by': a.reviewed_by,
        'reviewed_by_name': a.reviewed_by_name,
        'review_remarks': a.review_remarks,
        'created_at': a.created_at,
        'reviewed_at': a.reviewed_at,
    }


class DiscountApprovalListView(APIView):
    """GET /fees/discounts/approvals/?status=pending — list discount
    approval requests. Returns a plain array (deliberately not a paginated
    generics.ListAPIView — see StaffSalaryView for why that shape breaks
    naive frontend .map()/.filter() calls)."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        from .models import DiscountApprovalRequest

        qs = DiscountApprovalRequest.objects.select_related('class_id', 'sec_id')
        status_filter = request.query_params.get('status')
        if status_filter and status_filter != 'all':
            qs = qs.filter(status=status_filter)
        search = request.query_params.get('search')
        if search:
            qs = qs.filter(Q(student_name__icontains=search) | Q(admission_no__icontains=search))
        return Response([_serialize_discount_approval(a) for a in qs[:500]])


class DiscountApprovalActionView(APIView):
    """POST /fees/discounts/approvals/<pk>/action/ {action: 'approve'|'reject', review_remarks}
    Approving replays the request's stored rows into StudentFeeHeadMonthDiscount
    (re-validated against *current* dues — a row is clamped down if the
    student's balance has since dropped, e.g. from a partial payment)."""
    permission_classes = [IsSchoolAdmin]

    def post(self, request, pk):
        from apps.masters.models import Student
        from .models import DiscountApprovalRequest

        try:
            approval = DiscountApprovalRequest.objects.get(pk=pk)
        except DiscountApprovalRequest.DoesNotExist:
            return Response({'detail': 'Approval request not found'}, status=status.HTTP_404_NOT_FOUND)

        if approval.status != 'pending':
            return Response({'detail': f'This request was already {approval.status}.'}, status=status.HTTP_400_BAD_REQUEST)

        action = request.data.get('action')
        if action not in ('approve', 'reject'):
            return Response({'detail': "action must be 'approve' or 'reject'"}, status=status.HTTP_400_BAD_REQUEST)

        review_remarks = request.data.get('review_remarks', '')
        reviewer_name = getattr(request.user, 'full_name', '') or getattr(request.user, 'email', '')

        if action == 'reject':
            approval.status = 'rejected'
            approval.reviewed_by = request.user.id
            approval.reviewed_by_name = reviewer_name
            approval.review_remarks = review_remarks
            approval.reviewed_at = timezone.now()
            approval.save()
            return Response(_serialize_discount_approval(approval))

        try:
            student = Student.objects.get(id=approval.stu_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student no longer exists'}, status=status.HTTP_404_NOT_FOUND)

        breakdown = get_student_monthly_breakdown(student)
        balance_lookup = {}
        due_lookup = {}
        for head in breakdown['fee_structure']:
            for m in head['months']:
                balance_lookup[(head['head_number'], m['month'])] = m['balance']
                due_lookup[(head['head_number'], m['month'])] = m['due']

        adjusted = []
        for row in approval.rows:
            head_no, month = row['head_number'], row['month']
            balance = balance_lookup.get((head_no, month), 0)
            disc = min(float(row['discount_amount']), float(balance))
            if disc <= 0:
                adjusted.append(f"{row['head_name']} ({row['month_name']}): skipped — no balance remaining")
                continue
            if disc < float(row['discount_amount']) - 0.01:
                adjusted.append(f"{row['head_name']} ({row['month_name']}): reduced to ₹{disc:.2f} (balance changed since request)")
            StudentFeeHeadMonthDiscount.objects.update_or_create(
                stu_id=student.id, head_name=head_number_to_name(head_no), month=month, session=student.session,
                defaults={
                    'discount_amount': disc, 'actual_amount': due_lookup.get((head_no, month), 0),
                    'remarks': approval.request_remarks, 'category_name': approval.category_name or '',
                    'created_by': approval.requested_by,
                },
            )

        approval.status = 'approved'
        approval.reviewed_by = request.user.id
        approval.reviewed_by_name = reviewer_name
        approval.review_remarks = (review_remarks + (' | ' + '; '.join(adjusted) if adjusted else '')).strip(' |')
        approval.reviewed_at = timezone.now()
        approval.save()
        return Response(_serialize_discount_approval(approval))


class DiscountReportView(APIView):
    """Fee Management > Reports > Discount Report — every applied discount
    (StudentFeeHeadMonthDiscount row), student-wise, with which category
    (or 'Random' for manual entries) and how much, filterable by session/
    class/category/month/search."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()

        qs = StudentFeeHeadMonthDiscount.objects.all()
        if session:
            qs = qs.filter(session=session)
        month = params.get('month')
        if month:
            qs = qs.filter(month=month)

        category = params.get('category')
        if category == 'random':
            qs = qs.filter(category_name='')
        elif category:
            qs = qs.filter(category_name=category)

        qs = qs.order_by('-created_at')[:1000]

        stu_ids = {r.stu_id for r in qs}
        students = {s.id: s for s in Student.objects.filter(id__in=stu_ids)}

        class_filter = params.get('class_id')
        search = (params.get('search') or '').strip().lower()

        breakdown_cache = {}
        rows = []
        for r in qs:
            student = students.get(r.stu_id)
            if not student:
                continue
            if class_filter and str(student.class_id_id) != str(class_filter):
                continue
            if search and search not in student.student_name.lower() and search not in student.admission_no.lower():
                continue

            if student.id not in breakdown_cache:
                breakdown_cache[student.id] = get_student_monthly_breakdown(student)
            bd = breakdown_cache[student.id]
            if r.head_name == 'transport':
                head_name = 'Transport'
            else:
                head_no = int(r.head_name.replace('head', ''))
                head = next((h for h in bd['fee_structure'] if h['head_number'] == head_no), None)
                head_name = head['head_name'] if head else r.head_name
            resolved_class, resolved_section = resolve_student_class_section(student)

            rows.append({
                'id': r.id,
                'student_id': student.id,
                'student_name': student.student_name,
                'admission_no': student.admission_no,
                'class_name': resolved_class,
                'section': resolved_section,
                'head_name': head_name,
                'month': r.month,
                'month_name': MONTH_NAME_MAP.get(r.month, r.month),
                'actual_amount': float(r.actual_amount),
                'discount_amount': float(r.discount_amount),
                'category_name': r.category_name or '',
                'source': 'Category' if r.category_name else 'Random',
                'remarks': r.remarks,
                'session': r.session,
                'created_at': r.created_at,
            })

        total_discount = sum(x['discount_amount'] for x in rows)
        by_category = {}
        for x in rows:
            key = x['category_name'] or 'Random'
            by_category[key] = by_category.get(key, 0) + x['discount_amount']

        return Response({
            'rows': rows,
            'total_discount': round(total_discount, 2),
            'total_count': len(rows),
            'by_category': [
                {'category': k, 'total': round(v, 2)}
                for k, v in sorted(by_category.items(), key=lambda kv: -kv[1])
            ],
        })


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


TC_DATE_FIELDS = ['first_admission_date', 'dob_date', 'application_date', 'issue_date']
TC_TEXT_FIELDS = [
    'sl_no', 'admission_no', 'student_name', 'father_guardian_name', 'mother_name',
    'nationality', 'sc_st', 'first_admission_class',
    'last_class_studied', 'last_section_studied', 'last_exam_result', 'failed_details', 'subjects_studied',
    'qualified_promotion_to', 'dues_paid_upto', 'fee_concession', 'total_working_days',
    'working_days_present', 'ncc_scout_guide', 'games_activities', 'general_conduct',
    'reason_for_leaving', 'remarks',
]
TC_EDITABLE_FIELDS = TC_TEXT_FIELDS + TC_DATE_FIELDS


def _serialize_tc(tc):
    data = {f: getattr(tc, f) for f in TC_EDITABLE_FIELDS}
    data['generated'] = True
    return data


class TcIssuedReportView(APIView):
    """Students > TC Issued report — every student whose Transfer
    Certificate has been issued (Student.tc_issue='YES'), with full student
    details plus the TC's own issue_date/reason/sl_no where generated via
    the Transfer Certificate module (a student could in principle have
    tc_issue flipped without a TransferCertificate row if ever set another
    way, so this left-joins rather than requiring one)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student, TransferCertificate

        params = request.query_params
        students = Student.objects.filter(tc_issue='YES')
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )
        students = list(students.order_by('-updated_at')[:500])

        tcs = {
            tc.stu_id: tc
            for tc in TransferCertificate.objects.filter(stu_id__in=[s.id for s in students])
        }

        results = []
        for s in students:
            tc = tcs.get(s.id)
            resolved_class, resolved_section = resolve_student_class_section(s)
            results.append({
                'student_id': s.id,
                'admission_no': s.admission_no,
                'student_name': s.student_name,
                'father_name': s.father_name,
                'father_mobile': s.father_mobile,
                'class_name': resolved_class,
                'section': resolved_section,
                'session': s.session,
                'admission_date': s.admission_date,
                'date_of_birth': s.date_of_birth,
                'sl_no': tc.sl_no if tc else '',
                'reason_for_leaving': tc.reason_for_leaving if tc else '',
                'tc_issue_date': tc.issue_date if tc else None,
                'has_tc_record': tc is not None,
            })
        return Response(results)


class TransferCertificateListView(APIView):
    """Transfer Certificate landing list — every student a TC has been
    generated for, with current class/section joined in from Student, plus
    a link back into TransferCertificateView's form to view/edit/re-print."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student, TransferCertificate

        qs = TransferCertificate.objects.all().order_by('-updated_at')
        search = request.query_params.get('search')
        if search:
            qs = qs.filter(Q(student_name__icontains=search) | Q(admission_no__icontains=search))

        records = list(qs[:500])
        students = {s.id: s for s in Student.objects.filter(id__in=[tc.stu_id for tc in records])}

        results = []
        for tc in records:
            student = students.get(tc.stu_id)
            if student:
                resolved_class, resolved_section = resolve_student_class_section(student)
            else:
                resolved_class, resolved_section = tc.last_class_studied, ''
            results.append({
                'stu_id': tc.stu_id,
                'sl_no': tc.sl_no,
                'admission_no': tc.admission_no,
                'student_name': tc.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'reason_for_leaving': tc.reason_for_leaving,
                'issue_date': tc.issue_date,
                'generated_at': tc.created_at,
                'updated_at': tc.updated_at,
            })
        return Response(results)


class TransferCertificateView(APIView):
    """CBSE-format Transfer Certificate — opened in a new window from the
    Transfer Certificate search page once a student is picked.

    GET  -> the student's existing TC if one was already generated, else
            sensible defaults pre-filled from the Student record (so the
            form opens ready-to-review rather than blank).
    POST -> generates/updates (upserts) the TC — re-postable any number of
            times to edit after generation, per spec. On first generate it
            flips Student.tc_issue='YES', is_shown='NO' — TC-issued students
            are excluded from is_shown='YES' active-roster filters, but
            explicitly re-included by tc_issue='YES' wherever they should
            still surface (e.g. StudentsByClassView, TcIssuedReportView)."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request, student_id):
        from apps.masters.models import Student, TransferCertificate

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        resolved_class, resolved_section = resolve_student_class_section(student)

        try:
            tc = TransferCertificate.objects.get(stu_id=student_id)
            data = _serialize_tc(tc)
        except TransferCertificate.DoesNotExist:
            data = {
                'sl_no': '', 'admission_no': student.admission_no,
                'student_name': student.student_name,
                'father_guardian_name': student.father_name,
                'mother_name': student.mother_name,
                'nationality': 'Indian', 'sc_st': 'NA',
                'first_admission_date': student.admission_date,
                'first_admission_class': resolved_class,
                'dob_date': student.date_of_birth,
                'last_class_studied': resolved_class,
                'last_section_studied': resolved_section,
                'last_exam_result': '', 'failed_details': 'NA', 'subjects_studied': '',
                'qualified_promotion_to': '', 'dues_paid_upto': '', 'fee_concession': 'NO',
                'total_working_days': '', 'working_days_present': '', 'ncc_scout_guide': 'NA',
                'games_activities': 'NA', 'general_conduct': 'GOOD',
                'application_date': timezone.now().date(), 'issue_date': None,
                'reason_for_leaving': '', 'remarks': '',
                'generated': False,
            }

        data['student'] = {
            'id': student.id, 'admission_no': student.admission_no, 'student_name': student.student_name,
            'class_name': resolved_class, 'section': resolved_section,
        }
        return Response(data)

    def post(self, request, student_id):
        from apps.masters.models import Student, TransferCertificate

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        defaults = {f: request.data.get(f) or '' for f in TC_TEXT_FIELDS}
        for f in TC_DATE_FIELDS:
            defaults[f] = request.data.get(f) or None
        if not defaults['issue_date']:
            defaults['issue_date'] = timezone.now().date()

        tc, _ = TransferCertificate.objects.update_or_create(
            stu_id=student_id, defaults={**defaults, 'generated_by': request.user.id},
        )

        student.tc_issue = 'YES'
        student.is_shown = 'NO'
        student.save(update_fields=['tc_issue', 'is_shown', 'updated_at'])

        return Response(_serialize_tc(tc), status=status.HTTP_201_CREATED)


CHAR_CERT_TEXT_FIELDS = [
    'name', 'father_name', 'mother_name', 'village', 'post_office', 'police_station',
    'district', 'known_since_years', 'citizenship', 'gender', 'remarks',
]
CHAR_CERT_DATE_FIELDS = ['issue_date']


def _serialize_char_cert(c):
    data = {f: getattr(c, f) for f in CHAR_CERT_TEXT_FIELDS + CHAR_CERT_DATE_FIELDS}
    data['generated'] = True
    return data


class CharacterCertificateListView(APIView):
    """Character Certificate landing list — every student one has been
    generated for. Independent of TransferCertificate; Student record is
    never modified by this feature."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student, CharacterCertificate

        qs = CharacterCertificate.objects.all().order_by('-updated_at')
        search = request.query_params.get('search')
        if search:
            qs = qs.filter(Q(name__icontains=search))

        records = list(qs[:500])
        students = {s.id: s for s in Student.objects.filter(id__in=[c.stu_id for c in records])}

        results = []
        for c in records:
            student = students.get(c.stu_id)
            resolved_class, resolved_section = resolve_student_class_section(student) if student else ('', '')
            results.append({
                'stu_id': c.stu_id,
                'name': c.name,
                'admission_no': student.admission_no if student else '',
                'class_name': resolved_class,
                'section': resolved_section,
                'issue_date': c.issue_date,
                'generated_at': c.created_at,
                'updated_at': c.updated_at,
            })
        return Response(results)


class CharacterCertificateView(APIView):
    """GET  -> existing Character Certificate if generated, else defaults
              pre-filled from the Student record.
    POST -> generates/updates (upserts) — re-postable to edit after
            generation. Never touches the Student record (no status flip,
            unlike Transfer Certificate)."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request, student_id):
        from apps.masters.models import Student, CharacterCertificate

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        try:
            c = CharacterCertificate.objects.get(stu_id=student_id)
            data = _serialize_char_cert(c)
        except CharacterCertificate.DoesNotExist:
            data = {
                'name': student.student_name, 'father_name': student.father_name,
                'mother_name': student.mother_name, 'village': '', 'post_office': '',
                'police_station': '', 'district': '', 'known_since_years': '',
                'citizenship': 'India', 'gender': student.gender or 'M', 'remarks': '',
                'issue_date': timezone.now().date(),
                'generated': False,
            }

        resolved_class, resolved_section = resolve_student_class_section(student)
        data['student'] = {
            'id': student.id, 'admission_no': student.admission_no, 'student_name': student.student_name,
            'class_name': resolved_class, 'section': resolved_section,
        }
        return Response(data)

    def post(self, request, student_id):
        from apps.masters.models import Student, CharacterCertificate

        try:
            Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        defaults = {f: request.data.get(f) or '' for f in CHAR_CERT_TEXT_FIELDS}
        defaults['issue_date'] = request.data.get('issue_date') or timezone.now().date()

        c, _ = CharacterCertificate.objects.update_or_create(
            stu_id=student_id, defaults={**defaults, 'generated_by': request.user.id},
        )
        return Response(_serialize_char_cert(c), status=status.HTTP_201_CREATED)


BONAFIDE_TEXT_FIELDS = ['name', 'guardian_name', 'gender', 'roll_no', 'class_course', 'academic_year', 'purpose', 'remarks']
BONAFIDE_DATE_FIELDS = ['issue_date']


def _serialize_bonafide(b):
    data = {f: getattr(b, f) for f in BONAFIDE_TEXT_FIELDS + BONAFIDE_DATE_FIELDS}
    data['generated'] = True
    return data


class BonafideCertificateListView(APIView):
    """Bonafide Certificate landing list — mirrors CharacterCertificateListView."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student, BonafideCertificate

        qs = BonafideCertificate.objects.all().order_by('-updated_at')
        search = request.query_params.get('search')
        if search:
            qs = qs.filter(Q(name__icontains=search))

        records = list(qs[:500])
        students = {s.id: s for s in Student.objects.filter(id__in=[b.stu_id for b in records])}

        results = []
        for b in records:
            student = students.get(b.stu_id)
            resolved_class, resolved_section = resolve_student_class_section(student) if student else ('', '')
            results.append({
                'stu_id': b.stu_id,
                'name': b.name,
                'admission_no': student.admission_no if student else '',
                'class_name': resolved_class,
                'section': resolved_section,
                'issue_date': b.issue_date,
                'generated_at': b.created_at,
                'updated_at': b.updated_at,
            })
        return Response(results)


class BonafideCertificateView(APIView):
    """GET/POST — same generate/edit pattern as CharacterCertificateView,
    own table, never touches the Student record."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request, student_id):
        from apps.masters.models import Student, BonafideCertificate

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        resolved_class, resolved_section = resolve_student_class_section(student)

        try:
            b = BonafideCertificate.objects.get(stu_id=student_id)
            data = _serialize_bonafide(b)
        except BonafideCertificate.DoesNotExist:
            data = {
                'name': student.student_name, 'guardian_name': student.father_name,
                'gender': student.gender or 'M', 'roll_no': student.roll_no,
                'class_course': f'{resolved_class}-{resolved_section}',
                'academic_year': student.session, 'purpose': '', 'remarks': '',
                'issue_date': timezone.now().date(),
                'generated': False,
            }

        data['student'] = {
            'id': student.id, 'admission_no': student.admission_no, 'student_name': student.student_name,
            'class_name': resolved_class, 'section': resolved_section,
        }
        return Response(data)

    def post(self, request, student_id):
        from apps.masters.models import Student, BonafideCertificate

        try:
            Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found'}, status=status.HTTP_404_NOT_FOUND)

        defaults = {f: request.data.get(f) or '' for f in BONAFIDE_TEXT_FIELDS}
        defaults['issue_date'] = request.data.get('issue_date') or timezone.now().date()

        b, _ = BonafideCertificate.objects.update_or_create(
            stu_id=student_id, defaults={**defaults, 'generated_by': request.user.id},
        )
        return Response(_serialize_bonafide(b), status=status.HTTP_201_CREATED)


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
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])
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
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])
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
    """Distinct fee head names configured for the current session — powers
    the Head filter dropdown on Fee Summary. Always includes 'Transport'
    since it's a dedicated column independent of any class's FeeAmount row.
    Head names live in FeeHead (head1..head20), not FeeAmount, now that
    FeeAmount is one wide row per class+type+session rather than one row
    per head."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        session = request.query_params.get('session') or current_session_year()
        fee_head = FeeHead.objects.filter(session=session).first() if session else None
        names = []
        if fee_head:
            names = sorted({getattr(fee_head, f'head{i}') for i in range(1, 21) if getattr(fee_head, f'head{i}')})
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
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])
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


class TeacherDefaulterListView(APIView):
    """Teacher App: fee defaulters for the class + section the logged-in
    teacher is the Class Teacher of (StaffProxy.class_assigned/
    section_assigned — mirrors admin-backend's Staff.class_assigned/
    section_assigned onto the same shared `staff` table). Class/section are
    NEVER taken from the client — always derived from the teacher's own
    assignment — same shape/logic as PeriodDefaulterView above, just scoped.
    Optional ?from_month&to_month narrow the period, same as the Fee Panel's
    Defaulter Report; omitted means the full year."""
    permission_classes = [IsTeacher]

    def get(self, request):
        from apps.masters.models import Student
        from .models import StaffProxy

        staff = StaffProxy.objects.filter(id=request.user.staff_id).select_related('section_assigned').first()
        if staff is None or staff.class_assigned_id is None:
            return Response({'detail': 'You are not assigned as a Class Teacher for any class.', 'defaulters': []})

        class_id = staff.class_assigned_id
        section_id = staff.section_assigned.section_master_id if staff.section_assigned_id else None

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(is_shown='YES', class_id=class_id)
        if section_id is not None:
            students = students.filter(sec_id=section_id)
        if session:
            students = students.filter(session=session)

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

        return Response({'defaulters': results})


class DateWiseDefaulterView(APIView):
    """'Defaulter Date-wise' — pick an actual calendar From/To date range;
    finds which months' fee due-date (day DUE_DAY_OF_MONTH of that month,
    same convention as the Fee Dashboard's aging buckets) falls inside that
    range, then reports defaulters for exactly those months with a
    per-fee-head balance breakdown (not just a total, unlike Defaulter
    Report's month-dropdown version)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student
        from datetime import datetime, date

        params = request.query_params
        from_date_str = params.get('from_date')
        to_date_str = params.get('to_date')
        if not from_date_str or not to_date_str:
            return Response({'detail': 'from_date and to_date are required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            from_date = datetime.strptime(from_date_str, '%Y-%m-%d').date()
            to_date = datetime.strptime(to_date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response({'detail': 'from_date and to_date must be in YYYY-MM-DD format.'}, status=status.HTTP_400_BAD_REQUEST)
        if from_date > to_date:
            return Response({'detail': 'from_date must be on or before to_date.'}, status=status.HTTP_400_BAD_REQUEST)

        session = params.get('session') or current_session_year()
        session_start_year = None
        if session and '-' in session:
            try:
                session_start_year = int(session.split('-')[0])
            except ValueError:
                pass

        months_in_range = []
        if session_start_year:
            for m in MONTH_COLUMNS:
                cal_month, yr_off = MONTH_TO_CALENDAR[m]
                due_date = date(session_start_year + yr_off, cal_month, DUE_DAY_OF_MONTH)
                if from_date <= due_date <= to_date:
                    months_in_range.append(m)

        if not months_in_range:
            return Response({'months': [], 'results': []})

        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        results = []
        for student in students.order_by('student_name')[:500]:
            breakdown = get_student_monthly_breakdown(student, months=months_in_range)
            if not breakdown['fee_structure']:
                continue

            heads = []
            total_due = total_discount = total_paid = total_balance = 0.0
            for head in breakdown['fee_structure']:
                head_due = sum(m['due'] for m in head['months'])
                head_discount = sum(m['discount'] for m in head['months'])
                head_paid = sum(m['paid'] for m in head['months'])
                head_balance = sum(m['balance'] for m in head['months'])
                if head_balance <= 0:
                    continue
                heads.append({
                    'head_name': head['head_name'],
                    'due': round(head_due, 2), 'discount': round(head_discount, 2),
                    'paid': round(head_paid, 2), 'balance': round(head_balance, 2),
                })
                total_due += head_due
                total_discount += head_discount
                total_paid += head_paid
                total_balance += head_balance

            if total_balance <= 0 or not heads:
                continue  # fully paid for the selected date range — not a defaulter

            resolved_class, resolved_section = resolve_student_class_section(student)
            results.append({
                'student_id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'father_name': student.father_name,
                'father_mobile': student.father_mobile,
                'class_name': resolved_class,
                'section': resolved_section,
                'heads': heads,
                'total_due': round(total_due, 2),
                'total_discount': round(total_discount, 2),
                'total_paid': round(total_paid, 2),
                'total_balance': round(total_balance, 2),
            })

        return Response({
            'months': [MONTH_NAME_MAP[m] for m in months_in_range],
            'results': results,
        })


class StudentLedgerListView(APIView):
    """Student Ledger module — landing list. One row per student with
    net-of-discount total fee, paid, balance and a Paid/Partial/Unpaid
    status; 'View Ledger' on the frontend drills into StudentLedgerDetailView
    for that student's full running ledger."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.masters.models import Student

        params = request.query_params
        session = params.get('session') or current_session_year()
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])
        if params.get('search'):
            search = params['search']
            students = students.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )

        results = []
        for student in students.order_by('student_name')[:500]:
            breakdown = get_student_monthly_breakdown(student)
            if not breakdown['fee_structure']:
                continue

            total_fee = breakdown['total_due'] - breakdown['total_discount']
            total_paid = breakdown['total_paid']
            balance = breakdown['total_balance']
            if balance <= 0.01:
                fee_status = 'paid'
            elif total_paid > 0:
                fee_status = 'partial'
            else:
                fee_status = 'unpaid'

            resolved_class, resolved_section = resolve_student_class_section(student)
            results.append({
                'student_id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'total_fee': round(total_fee, 2),
                'total_paid': round(total_paid, 2),
                'balance': round(balance, 2),
                'status': fee_status,
            })

        return Response(results)


class StudentLedgerDetailView(APIView):
    """Full accounting-style running ledger for one student — every month's
    fee charge is a Debit (dated at that month's due-date), every discount a
    Credit, every FeePaid receipt a Credit, all sorted chronologically with
    a running balance. Scoped to the student's current session only (same
    convention as every other fee view in this file)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, student_id):
        from apps.masters.models import Student
        from datetime import date as date_cls

        try:
            student = Student.objects.get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        breakdown = get_student_monthly_breakdown(student)
        if not breakdown['fee_structure']:
            return Response({'detail': 'This student has no fee structure assigned.'}, status=status.HTTP_400_BAD_REQUEST)

        session_start_year = None
        if student.session and '-' in student.session:
            try:
                session_start_year = int(student.session.split('-')[0])
            except ValueError:
                pass

        def due_date_for(month_abbr, fallback_year_date):
            if not session_start_year:
                return fallback_year_date
            cal_month, yr_off = MONTH_TO_CALENDAR[month_abbr]
            return date_cls(session_start_year + yr_off, cal_month, DUE_DAY_OF_MONTH)

        month_due = {m: 0.0 for m in MONTH_COLUMNS}
        month_discount = {m: 0.0 for m in MONTH_COLUMNS}
        for head in breakdown['fee_structure']:
            for m in head['months']:
                month_due[m['month']] += m['due']
                month_discount[m['month']] += m['discount']

        entries = []
        for m in MONTH_COLUMNS:
            d = due_date_for(m, student.admission_date)
            due = month_due[m]
            if due > 0:
                entries.append({
                    'date': d, 'voucher_no': '', 'particular': f'Fee Charge — {MONTH_NAME_MAP[m]} {d.year}',
                    'debit': round(due, 2), 'credit': 0.0, 'mode': '', 'remarks': '',
                })
            disc = month_discount[m]
            if disc > 0:
                entries.append({
                    'date': d, 'voucher_no': '', 'particular': f'Discount — {MONTH_NAME_MAP[m]} {d.year}',
                    'debit': 0.0, 'credit': round(disc, 2), 'mode': '', 'remarks': 'Discount / concession',
                })

        for p in FeePaid.objects.filter(stu_id=student.id, session=student.session, type='REGULAR').order_by('date', 'id'):
            entries.append({
                'date': p.date, 'voucher_no': p.rec_no, 'particular': f'Fee Payment — Receipt #{p.rec_no}',
                'debit': 0.0, 'credit': float(p.amount), 'mode': p.mode, 'remarks': p.remarks,
            })

        entries.sort(key=lambda e: (e['date'], 0 if e['debit'] > 0 else 1))

        running = 0.0
        transactions = [{
            'date': None, 'voucher_no': '', 'particular': 'Opening Balance',
            'debit': 0.0, 'credit': 0.0, 'running_balance': 0.0, 'mode': '', 'remarks': '',
        }]
        for e in entries:
            running += e['debit'] - e['credit']
            transactions.append({
                'date': e['date'], 'voucher_no': e['voucher_no'], 'particular': e['particular'],
                'debit': e['debit'], 'credit': e['credit'], 'running_balance': round(running, 2),
                'mode': e['mode'], 'remarks': e['remarks'],
            })

        resolved_class, resolved_section = resolve_student_class_section(student)
        return Response({
            'student': {
                'student_id': student.id,
                'admission_no': student.admission_no,
                'student_name': student.student_name,
                'father_name': student.father_name,
                'class_name': resolved_class,
                'section': resolved_section,
                'session': student.session,
            },
            'total_fee': round(breakdown['total_due'] - breakdown['total_discount'], 2),
            'total_paid': round(breakdown['total_paid'], 2),
            'balance': round(breakdown['total_balance'], 2),
            'transactions': transactions,
        })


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
        students = Student.objects.filter(is_shown='YES')
        if session:
            students = students.filter(session=session)
        if params.get('class_id'):
            students = students.filter(class_id=params['class_id'])
        if params.get('section_id'):
            students = students.filter(sec_id=params['section_id'])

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
        queries = {q.id: q for q in AdmissionQuery.objects.filter(id__in=query_ids).select_related('class_id')}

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
                resolved_class, resolved_section = (query.class_id.class_name, '') if query else ('', '')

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

        students_qs = Student.objects.filter(is_shown='YES')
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
            receipts_qs = receipts_qs.filter(session=session)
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


# ── Razorpay Online Payment ────────────────────────────────────────────────

class RazorpayCreateOrderView(APIView):
    """Create a Razorpay order for student fee payment.
    POST body — multi-month (preferred): { student_id, months: [..], heads_by_month: {month: {head_number: amount}} }
    POST body — legacy single-month:      { student_id, month, heads: {head_number: amount} }
    Returns: { order_id, amount, currency, key_id, student info }

    Callable by staff (Fee Panel's Online Payment) or by a student paying
    their own fees (Student App) — a student token always pays for itself:
    student_id is taken from the token, any client-sent value is ignored, so
    a student can never start an order for someone else's account.
    """
    permission_classes = [IsSchoolStaff | IsStudent]

    def post(self, request):
        import razorpay
        from apps.masters.models import Student
        import uuid

        if getattr(request.user, 'is_student', False):
            student_id = request.user.student_id
        else:
            student_id = request.data.get('student_id')
        months         = request.data.get('months')
        heads_by_month = request.data.get('heads_by_month')
        month          = request.data.get('month', '')
        heads          = request.data.get('heads', {})  # {head_number_str: amount}

        if not student_id:
            return Response({'detail': 'student_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            student = Student.objects.get(id=student_id, is_shown='YES')
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        resolved_class, resolved_section = resolve_student_class_section(student)

        months_breakdown = {}
        head_kwargs = {}

        if months or heads_by_month:
            if not isinstance(months, list) or not months:
                return Response({'detail': 'months must be a non-empty list.'}, status=status.HTTP_400_BAD_REQUEST)
            if not isinstance(heads_by_month, dict) or not heads_by_month:
                return Response({'detail': 'heads_by_month is required.'}, status=status.HTTP_400_BAD_REQUEST)
            for m in months:
                if m not in MONTH_COLUMNS:
                    return Response({'detail': f'Invalid month: {m}'}, status=status.HTTP_400_BAD_REQUEST)
                cleaned = {}
                for k, v in (heads_by_month.get(m) or {}).items():
                    try:
                        n, amt = int(k), float(v)
                    except (TypeError, ValueError):
                        continue
                    if 1 <= n <= 20 and amt > 0:
                        cleaned[str(n)] = amt
                        head_kwargs[f'head{n}'] = head_kwargs.get(f'head{n}', 0) + amt
                if cleaned:
                    months_breakdown[m] = cleaned
            if not months_breakdown:
                return Response({'detail': 'Total amount must be greater than 0.'}, status=status.HTTP_400_BAD_REQUEST)
            total = sum(sum(hm.values()) for hm in months_breakdown.values())
            month_field_value = ','.join(months_breakdown.keys())
        else:
            if not heads:
                return Response({'detail': 'heads (fee amounts) are required.'}, status=status.HTTP_400_BAD_REQUEST)
            total = sum(float(v or 0) for v in heads.values())
            if total <= 0:
                return Response({'detail': 'Total amount must be greater than 0.'}, status=status.HTTP_400_BAD_REQUEST)
            for k, v in heads.items():
                try:
                    n = int(k)
                    if 1 <= n <= 20:
                        head_kwargs[f'head{n}'] = float(v) if v else None
                except (ValueError, TypeError):
                    pass
            month_field_value = month

        key_id     = settings.RAZORPAY_KEY_ID
        key_secret = settings.RAZORPAY_KEY_SECRET
        client = razorpay.Client(auth=(key_id, key_secret))
        client.cert_path = False  # Windows SSL cert chain fix (SDK passes verify=cert_path per request)

        amount_paise = int(round(total * 100))  # Razorpay needs paise
        order = client.order.create({
            'amount':   amount_paise,
            'currency': 'INR',
            'receipt':  f'fee_{student_id}_{uuid.uuid4().hex[:8]}',
            'notes': {
                'student_id':   str(student_id),
                'student_name': student.student_name,
                'admission_no': student.admission_no,
                'month':        month_field_value,
            },
        })

        session = current_session_year()
        FeePaidOnline.objects.create(
            stu_id       = student.id,
            admission_no = student.admission_no,
            student_name = student.student_name,
            class_id_id  = student.class_id_id,
            sec_id_id    = student.sec_id_id,
            session      = session or '',
            month        = month_field_value,
            total_amount = total,
            months_breakdown = months_breakdown,
            razorpay_order_id = order['id'],
            status       = 'pending',
            **head_kwargs,
        )

        return Response({
            'order_id':    order['id'],
            'amount':      amount_paise,
            'currency':    'INR',
            'key_id':      key_id,
            'student_name': student.student_name,
            'admission_no': student.admission_no,
        })


class RazorpayVerifyPaymentView(APIView):
    """Verify Razorpay payment signature, update FeePaidOnline status,
    and create a matching FeePaid row on success.
    POST: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
    Callable by staff or by the student who owns the order (see
    RazorpayCreateOrderView) — a student token can only ever verify their
    own order, checked below since the signature alone doesn't prove whose
    order it is.
    """
    permission_classes = [IsSchoolStaff | IsStudent]

    def post(self, request):
        import razorpay
        import hmac, hashlib, uuid
        from django.utils import timezone

        order_id   = request.data.get('razorpay_order_id', '')
        payment_id = request.data.get('razorpay_payment_id', '')
        signature  = request.data.get('razorpay_signature', '')

        if not all([order_id, payment_id, signature]):
            return Response({'detail': 'order_id, payment_id and signature are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            online = FeePaidOnline.objects.get(razorpay_order_id=order_id)
        except FeePaidOnline.DoesNotExist:
            return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        if getattr(request.user, 'is_student', False) and online.stu_id != request.user.student_id:
            return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Verify signature
        key_secret = settings.RAZORPAY_KEY_SECRET
        msg = f'{order_id}|{payment_id}'.encode()
        expected_sig = hmac.new(key_secret.encode(), msg, hashlib.sha256).hexdigest()  # noqa: S324

        if not hmac.compare_digest(expected_sig, signature):
            online.status = 'failed'
            online.razorpay_payment_id = payment_id
            online.razorpay_signature  = signature
            online.save(update_fields=['status', 'razorpay_payment_id', 'razorpay_signature', 'updated_at'])
            return Response({'detail': 'Payment signature verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

        rec_nos = []
        if online.months_breakdown:
            # Multi-month payment — one FeePaid row per month, same trans_id
            # ties them all back to this single Razorpay payment.
            for month, head_amounts in online.months_breakdown.items():
                head_kwargs = {f'head{n}': amt for n, amt in ((int(k), v) for k, v in head_amounts.items())}
                month_total = sum(head_kwargs.values())
                rec_no = f'ONL-{uuid.uuid4().hex[:10].upper()}'
                FeePaid.objects.create(
                    stu_id   = online.stu_id,
                    type     = 'REGULAR',
                    session  = online.session,
                    month    = month,
                    mode     = 'online',
                    rec_no   = rec_no,
                    trans_id = payment_id,
                    date     = timezone.now().date(),
                    amount   = month_total,
                    remarks  = f'Razorpay | {payment_id}',
                    **head_kwargs,
                )
                rec_nos.append(rec_no)
        else:
            # Legacy single-month payment
            head_kwargs = {}
            for n in range(1, 21):
                val = getattr(online, f'head{n}', None)
                if val is not None:
                    head_kwargs[f'head{n}'] = val

            rec_no = f'ONL-{uuid.uuid4().hex[:10].upper()}'
            FeePaid.objects.create(
                stu_id   = online.stu_id,
                type     = 'REGULAR',
                session  = online.session,
                month    = online.month,
                mode     = 'online',
                rec_no   = rec_no,
                trans_id = payment_id,
                date     = timezone.now().date(),
                amount   = online.total_amount,
                remarks  = f'Razorpay | {payment_id}',
                **head_kwargs,
            )
            rec_nos.append(rec_no)

        # Update FeePaidOnline
        online.razorpay_payment_id = payment_id
        online.razorpay_signature  = signature
        online.status              = 'success'
        online.fee_paid_rec_no     = rec_nos[0]
        online.save(update_fields=[
            'razorpay_payment_id', 'razorpay_signature',
            'status', 'fee_paid_rec_no', 'updated_at',
        ])

        return Response({
            'detail':     'Payment verified and recorded successfully.',
            'rec_no':     rec_nos[0],
            'rec_nos':    rec_nos,
            'payment_id': payment_id,
            'amount':     str(online.total_amount),
        })


class FeePaidOnlineListView(APIView):
    """List all online payment records (FeePaidOnline) with filters."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        qs = FeePaidOnline.objects.select_related('class_id', 'sec_id')
        status_filter = request.query_params.get('status')
        search        = request.query_params.get('q', '').strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(
                Q(student_name__icontains=search) | Q(admission_no__icontains=search)
            )
        rows = []
        for o in qs[:200]:
            rows.append({
                'id':                   o.id,
                'stu_id':               o.stu_id,
                'admission_no':         o.admission_no,
                'student_name':         o.student_name,
                'class_name':           o.class_id.class_name,
                'section':              o.sec_id.section if o.sec_id_id else None,
                'session':              o.session,
                'month':                o.month,
                'total_amount':         str(o.total_amount),
                'razorpay_order_id':    o.razorpay_order_id,
                'razorpay_payment_id':  o.razorpay_payment_id,
                'status':               o.status,
                'fee_paid_rec_no':      o.fee_paid_rec_no,
                'created_at':           o.created_at,
            })
        return Response(rows)


class StaffDepartmentListView(APIView):
    """GET /fees/staff/departments/ — list active departments from tenant DB."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        from .models import StaffDepartment
        depts = list(StaffDepartment.objects.filter(status='active').values('id', 'name'))
        return Response(depts)


class StaffSalaryView(APIView):
    """
    GET  /fees/staff/salary/            — list staff with salary details
    POST /fees/staff/salary/<staff_id>/ — upsert salary detail for one staff
    """
    permission_classes = [IsSchoolAdmin]

    def get(self, request, staff_id=None):
        from .models import StaffProxy, StaffSalaryDetailProxy
        staff_type = request.query_params.get('staff_type', '')
        dept_id = request.query_params.get('department', '')

        qs = StaffProxy.objects.filter(status='active').select_related('department', 'designation')
        if staff_type:
            qs = qs.filter(staff_type=staff_type)
        if dept_id:
            qs = qs.filter(department_id=dept_id)

        try:
            staff_list = list(qs)
        except Exception as e:
            return Response({'error': f'Cannot query staff table: {e}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Bulk-fetch salary details in one query instead of N reverse-accessor hits.
        # Catch ANY exception (e.g. ProgrammingError when migration 0009 hasn't been
        # applied yet and staff_salary_details table doesn't exist) — in that case
        # every staff member gets salary=null, which is still a valid/useful response.
        salary_map = {}
        if staff_list:
            try:
                for sd in StaffSalaryDetailProxy.objects.filter(staff_id__in=[s.id for s in staff_list]):
                    salary_map[sd.staff_id] = sd
            except Exception:
                pass

        result = []
        for s in staff_list:
            sd = salary_map.get(s.id)
            result.append({
                'staff_id': s.id,
                'employee_id': s.employee_id,
                'full_name': f'{s.first_name} {s.last_name}',
                'first_name': s.first_name,
                'last_name': s.last_name,
                'email': s.email,
                'phone': s.phone,
                'staff_type': s.staff_type,
                'department': s.department.name if s.department else '',
                'department_id': s.department_id,
                'designation': s.designation.name if s.designation else '',
                'joining_date': s.joining_date,
                'salary_detail': {
                    'ctc': float(sd.ctc) if sd and sd.ctc is not None else None,
                    'basic': float(sd.basic),
                    'hra': float(sd.hra),
                    'ta': float(sd.ta),
                    'da': float(sd.da),
                    'actual_salary': float(sd.actual_salary),
                    'pf': float(sd.pf),
                    'esi': float(sd.esi),
                    'tds': float(sd.tds),
                    'other_deduction': float(sd.other_deduction),
                    'net_salary': float(sd.net_salary),
                    'bank_name': sd.bank_name,
                    'account_no': sd.account_no,
                    'ifsc_code': sd.ifsc_code,
                } if sd else None,
            })
        return Response(result)

    def post(self, request, staff_id):
        from .models import StaffProxy, StaffSalaryDetailProxy
        if not StaffProxy.objects.filter(id=staff_id).exists():
            return Response({'error': 'Staff not found'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        try:
            sd = StaffSalaryDetailProxy.objects.get(staff_id=staff_id)
        except StaffSalaryDetailProxy.DoesNotExist:
            sd = StaffSalaryDetailProxy(staff_id=staff_id)

        nullable_decimal_fields = {'ctc'}
        decimal_fields = {'ctc', 'basic', 'hra', 'ta', 'da', 'actual_salary',
                           'pf', 'esi', 'tds', 'other_deduction', 'net_salary'}
        text_fields = {'bank_name', 'account_no', 'ifsc_code'}

        for field in decimal_fields | text_fields:
            if field not in data:
                continue
            value = data[field]
            if field in decimal_fields and (value is None or value == ''):
                value = None if field in nullable_decimal_fields else 0
            setattr(sd, field, value)
        sd.save()
        return Response({'status': 'saved'})


# ── Generate Salary / Bank Letter ──────────────────────────────────────────
# Administration > Salary. StaffSalaryDetailProxy (above) is the per-staff
# salary STRUCTURE master (set once, edited anytime). StaffSalaryMonthly is
# a per-(staff, month, session) payroll RUN snapshotted from that structure
# — Generate Salary creates/refreshes it, Finalize Salary locks it. Bank
# Letter reads the same monthly rows; no separate storage of its own.

SALARY_FIELDS = ('basic', 'hra', 'ta', 'da', 'actual_salary', 'pf', 'esi', 'tds', 'other_deduction', 'net_salary')


def _serialize_salary_month(row):
    return {
        'id': row.id, 'staff_id': row.staff_id, 'employee_id': row.employee_id,
        'full_name': row.full_name, 'department': row.department, 'designation': row.designation,
        'month': row.month, 'month_name': MONTH_NAME_MAP.get(row.month, row.month), 'session': row.session,
        **{f: float(getattr(row, f)) for f in SALARY_FIELDS},
        'bank_name': row.bank_name, 'account_no': row.account_no, 'ifsc_code': row.ifsc_code,
        'is_finalized': row.is_finalized,
        'generated_at': row.generated_at, 'updated_at': row.updated_at,
    }


class GenerateSalaryView(APIView):
    """POST { month } — generate this session's payroll run for `month`, one
    StaffSalaryMonthly row per active staff member who has a salary
    structure configured (StaffSalaryDetailProxy) and doesn't already have a
    row for this month. Staff with no structure yet are skipped (nothing to
    snapshot) and reported back.
    Safe to re-run before finalization — it only ever ADDS rows for staff
    who don't have one yet (e.g. a new hire, or a staff member whose
    structure was just configured); it never touches an existing row, so it
    can't clobber edits made via SalaryMonthDetailView. A 400 once the month
    is finalized — see FinalizeSalaryView."""
    permission_classes = [IsSchoolAdmin]

    def post(self, request):
        from .models import StaffProxy, StaffSalaryDetailProxy, StaffSalaryMonthly

        month = request.data.get('month')
        if month not in MONTH_COLUMNS:
            return Response({'detail': 'A valid month is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        if not session:
            return Response({'detail': 'No active session.'}, status=status.HTTP_400_BAD_REQUEST)

        if StaffSalaryMonthly.objects.filter(month=month, session=session, is_finalized=True).exists():
            return Response({'detail': f'{MONTH_NAME_MAP.get(month, month)} {session} is already finalized — cannot regenerate.'}, status=status.HTTP_400_BAD_REQUEST)

        existing_staff_ids = set(StaffSalaryMonthly.objects.filter(month=month, session=session).values_list('staff_id', flat=True))
        staff_qs = StaffProxy.objects.filter(status='active').select_related('department', 'designation').exclude(id__in=existing_staff_ids)
        structures = {sd.staff_id: sd for sd in StaffSalaryDetailProxy.objects.filter(staff_id__in=[s.id for s in staff_qs])}

        generated, skipped = 0, 0
        new_rows = []
        for s in staff_qs:
            sd = structures.get(s.id)
            if sd is None:
                skipped += 1
                continue
            new_rows.append(StaffSalaryMonthly(
                staff_id=s.id, month=month, session=session,
                employee_id=s.employee_id, full_name=f'{s.first_name} {s.last_name}'.strip(),
                department=s.department.name if s.department else '',
                designation=s.designation.name if s.designation else '',
                **{f: getattr(sd, f) for f in SALARY_FIELDS},
                bank_name=sd.bank_name, account_no=sd.account_no, ifsc_code=sd.ifsc_code,
            ))
            generated += 1
        StaffSalaryMonthly.objects.bulk_create(new_rows)

        from utils.activity import log_activity
        log_activity(
            request, action='create', module='Administration', sub_module='Generate Salary',
            description=f"Generated salary for {generated} staff — {MONTH_NAME_MAP.get(month, month)} {session}"
                        + (f' ({skipped} skipped — no salary structure set)' if skipped else ''),
        )

        detail = f'{generated} salary record(s) generated.' if generated else 'No new salary records to generate.'
        if existing_staff_ids:
            detail += f' {len(existing_staff_ids)} already existed and were left untouched.'
        if skipped:
            detail += f' {skipped} staff skipped — no salary structure set.'

        return Response({
            'detail': detail, 'generated': generated, 'skipped': skipped, 'already_existing': len(existing_staff_ids),
        }, status=status.HTTP_201_CREATED)


class SalaryMonthListView(APIView):
    """GET ?month=apr — this session's payroll run for that month, plus
    whether it's finalized (checked once here so the frontend doesn't need
    to derive it from every row)."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        from .models import StaffSalaryMonthly

        month = request.query_params.get('month')
        if month not in MONTH_COLUMNS:
            return Response({'detail': 'A valid month is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        rows = StaffSalaryMonthly.objects.filter(month=month, session=session)
        is_finalized = rows.filter(is_finalized=True).exists()

        return Response({
            'month': month, 'session': session, 'is_finalized': is_finalized,
            'salaries': [_serialize_salary_month(r) for r in rows],
        })


class SalaryMonthDetailView(APIView):
    """PATCH one employee's generated monthly row — the Salary Details edit
    action. Blocked once that month is finalized."""
    permission_classes = [IsSchoolAdmin]

    def patch(self, request, pk):
        from .models import StaffSalaryMonthly

        try:
            row = StaffSalaryMonthly.objects.get(pk=pk)
        except StaffSalaryMonthly.DoesNotExist:
            return Response({'detail': 'Salary record not found.'}, status=status.HTTP_404_NOT_FOUND)

        if row.is_finalized:
            return Response({'detail': 'This month is finalized — editing is disabled.'}, status=status.HTTP_400_BAD_REQUEST)

        data = request.data
        text_fields = ('bank_name', 'account_no', 'ifsc_code')
        for field in set(SALARY_FIELDS) | set(text_fields):
            if field not in data:
                continue
            value = data[field]
            if field in SALARY_FIELDS:
                value = value or 0
            setattr(row, field, value)
        row.save()

        from utils.activity import log_activity
        log_activity(
            request, action='update', module='Administration', sub_module='Generate Salary',
            description=f"Edited salary for {row.full_name} — {MONTH_NAME_MAP.get(row.month, row.month)} {row.session}",
            record_id=row.id, record_name=row.full_name,
        )

        return Response(_serialize_salary_month(row))


class FinalizeSalaryView(APIView):
    """POST { month } — lock this session's payroll run for `month`.
    Marks every row is_finalized=True in bulk; after this, editing and
    regeneration for that month are both blocked (see SalaryMonthDetailView/
    GenerateSalaryView)."""
    permission_classes = [IsSchoolAdmin]

    def post(self, request):
        from .models import StaffSalaryMonthly

        month = request.data.get('month')
        if month not in MONTH_COLUMNS:
            return Response({'detail': 'A valid month is required.'}, status=status.HTTP_400_BAD_REQUEST)

        session = current_session_year()
        rows = StaffSalaryMonthly.objects.filter(month=month, session=session)
        if not rows.exists():
            return Response({'detail': 'No salary has been generated for this month yet.'}, status=status.HTTP_400_BAD_REQUEST)
        if rows.filter(is_finalized=True).exists():
            return Response({'detail': 'This month is already finalized.'}, status=status.HTTP_400_BAD_REQUEST)

        count = rows.update(is_finalized=True)

        from utils.activity import log_activity
        log_activity(
            request, action='update', module='Administration', sub_module='Generate Salary',
            description=f"Finalized salary for {count} staff — {MONTH_NAME_MAP.get(month, month)} {session}",
        )

        return Response({'detail': f'Salary finalized for {count} staff.', 'count': count})


# ---------------------------------------------------------------------------
# Administration > Accounting > Daily Expense
# ---------------------------------------------------------------------------

class ExpenseHeadListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = ExpenseHeadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = ExpenseHead.objects.all()


class ExpenseHeadDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ExpenseHeadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = ExpenseHead.objects.all()


class ExpenseSubheadListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = ExpenseSubheadSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        qs = ExpenseSubhead.objects.select_related('head').all()
        head_id = self.request.query_params.get('head_id')
        if head_id:
            qs = qs.filter(head_id=head_id)
        return qs


class ExpenseSubheadDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ExpenseSubheadSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = ExpenseSubhead.objects.all()


class ExpenseAccountListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = ExpenseAccountSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = ExpenseAccount.objects.all()


class ExpenseAccountDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ExpenseAccountSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = ExpenseAccount.objects.all()


class TotalFeeCollectedView(APIView):
    """GET — total fee collected school-wide (all sessions, FeePaid ledger).
    Used by Define Accounts to default a new account's opening balance to
    how much fee the school has actually collected so far."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        total = FeePaid.objects.aggregate(total=Sum('amount'))['total'] or 0
        return Response({'total_fee_collected': float(total)})


class DailyExpenseListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = DailyExpenseSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        qs = DailyExpense.objects.select_related('account', 'head', 'subhead').all()
        params = self.request.query_params
        if params.get('account_id'):
            qs = qs.filter(account_id=params['account_id'])
        if params.get('head_id'):
            qs = qs.filter(head_id=params['head_id'])
        if params.get('date_from'):
            qs = qs.filter(date__gte=params['date_from'])
        if params.get('date_to'):
            qs = qs.filter(date__lte=params['date_to'])
        return qs

    def perform_create(self, serializer):
        serializer.save(
            created_by=getattr(self.request.user, 'id', None),
            session=serializer.validated_data.get('session') or current_session_year(),
        )


class DailyExpenseDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DailyExpenseSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DailyExpense.objects.all()
