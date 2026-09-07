from rest_framework import serializers
from django.db.models import Sum
from .models import (
    FeeHead, FeeAmount, FeeStructure, DiscountHead, StudentFeeDiscount,
    FeeReceipt, FeeReceiptItem, AdditionalFee, DepositFee,
    BookSet, Book, BookSale, UniformItem, UniformSale, UniformSaleItem,
    UniformReturn, UniformReturnItem,
    StudentAdditionalHead, AdmitCard,
    AdmissionQuery, FeePaid, StudentFeeDetail, StudentFeeHeadMonthDiscount,
    DiscountCategory,
    ExpenseHead, ExpenseSubhead, ExpenseAccount, DailyExpense,
)


class FeeAmountSerializer(serializers.ModelSerializer):
    # Plain CharField (not the model's auto ChoiceField) so a lowercase
    # 'old'/'new' from a caller reaches validate_type() below to be
    # upper-cased BEFORE choice validation, instead of being rejected by it.
    type = serializers.CharField()

    class Meta:
        model = FeeAmount
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate_type(self, value):
        # FeeAmount.type is upper-case ('OLD'/'NEW') — normalize here so
        # callers (frontend dropdowns, other apps' lowercase 'old'/'new')
        # don't need to know that convention themselves.
        value = (value or '').upper()
        if value not in ('OLD', 'NEW'):
            raise serializers.ValidationError("type must be 'OLD' or 'NEW'.")
        return value


class FeeHeadSerializer(serializers.ModelSerializer):
    class Meta:
        model = FeeHead
        fields = '__all__'


class FeeStructureSerializer(serializers.ModelSerializer):
    fee_head_name = serializers.CharField(source='fee_head.name', read_only=True)

    class Meta:
        model = FeeStructure
        fields = '__all__'


class DiscountHeadSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiscountHead
        fields = '__all__'


class DiscountCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = DiscountCategory
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class StudentFeeDiscountSerializer(serializers.ModelSerializer):
    discount_head_name = serializers.CharField(source='discount_head.name', read_only=True)
    fee_head_name = serializers.CharField(source='fee_head.name', read_only=True, allow_null=True)

    class Meta:
        model = StudentFeeDiscount
        fields = '__all__'


class FeeReceiptItemSerializer(serializers.ModelSerializer):
    fee_head_name = serializers.CharField(source='fee_head.name', read_only=True)

    class Meta:
        model = FeeReceiptItem
        fields = '__all__'


class FeeReceiptSerializer(serializers.ModelSerializer):
    items = FeeReceiptItemSerializer(many=True, read_only=True)

    class Meta:
        model = FeeReceipt
        fields = '__all__'
        read_only_fields = ['id', 'receipt_no', 'created_at']


class FeeReceiptListSerializer(serializers.ModelSerializer):
    # class_name/section_name kept as the output field names (frontend
    # compatibility) even though the model now stores class_id/sec_id FKs.
    class_name = serializers.CharField(source='class_id.class_name', read_only=True)
    section_name = serializers.CharField(source='sec_id.section', read_only=True)

    class Meta:
        model = FeeReceipt
        fields = [
            'id', 'receipt_no', 'student_name', 'admission_no', 'class_name',
            'section_name', 'payment_date', 'payment_mode', 'net_amount',
            'status', 'created_at'
        ]


class PayFeeSerializer(serializers.Serializer):
    student_id = serializers.IntegerField()
    student_name = serializers.CharField()
    # class_id/sec_id are NOT taken from the client — PayFeeView resolves them
    # server-side from the Student record itself (via student_id), since
    # they're being frozen into an immutable receipt and shouldn't trust
    # whatever the frontend happened to have on hand.
    admission_no = serializers.CharField()
    session = serializers.CharField()
    payment_mode = serializers.ChoiceField(choices=['cash', 'cheque', 'online', 'upi', 'card', 'dd'])
    payment_date = serializers.DateField()
    cheque_no = serializers.CharField(required=False, allow_blank=True)
    cheque_date = serializers.DateField(required=False, allow_null=True)
    bank_name = serializers.CharField(required=False, allow_blank=True)
    transaction_id = serializers.CharField(required=False, allow_blank=True)
    remarks = serializers.CharField(required=False, allow_blank=True)
    items = serializers.ListField(child=serializers.DictField())


class AdditionalFeeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdditionalFee
        fields = '__all__'


class StudentAdditionalHeadSerializer(serializers.ModelSerializer):
    head_name = serializers.CharField(source='additional_head.name', read_only=True)
    month_label = serializers.SerializerMethodField()

    class Meta:
        model = StudentAdditionalHead
        fields = '__all__'

    def get_month_label(self, obj):
        return dict(StudentAdditionalHead.MONTH_CHOICES).get(obj.month, obj.month)


class AdmitCardSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdmitCard
        fields = '__all__'


class DepositFeeSerializer(serializers.ModelSerializer):
    class Meta:
        model = DepositFee
        fields = '__all__'


class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = '__all__'


class BookSetSerializer(serializers.ModelSerializer):
    books = BookSerializer(many=True, read_only=True)

    class Meta:
        model = BookSet
        fields = '__all__'


class BookSaleSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookSale
        fields = '__all__'


class UniformItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = UniformItem
        fields = '__all__'


class UniformSaleItemSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='uniform_item.name', read_only=True)
    item_size = serializers.CharField(source='uniform_item.size', read_only=True)
    returnable_qty = serializers.SerializerMethodField()

    class Meta:
        model = UniformSaleItem
        fields = '__all__'

    def get_returnable_qty(self, obj):
        return obj.quantity - obj.returned_qty


class UniformReturnItemSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='sale_item.uniform_item.name', read_only=True)
    item_size = serializers.CharField(source='sale_item.uniform_item.size', read_only=True)

    class Meta:
        model = UniformReturnItem
        fields = '__all__'


class UniformReturnSerializer(serializers.ModelSerializer):
    items = UniformReturnItemSerializer(many=True, read_only=True)
    receipt_no_original = serializers.CharField(source='sale.receipt_no', read_only=True)
    student_name = serializers.CharField(source='sale.student_name', read_only=True)

    class Meta:
        model = UniformReturn
        fields = '__all__'


class UniformSaleSerializer(serializers.ModelSerializer):
    items = UniformSaleItemSerializer(many=True, read_only=True)
    returns = UniformReturnSerializer(many=True, read_only=True)

    class Meta:
        model = UniformSale
        fields = '__all__'


class UniformSaleListSerializer(serializers.ModelSerializer):
    class_name = serializers.CharField(source='class_id.class_name', read_only=True, default=None)
    section = serializers.CharField(source='sec_id.section', read_only=True, default=None)

    class Meta:
        model = UniformSale
        fields = [
            'id', 'receipt_no', 'student_name', 'admission_no', 'class_name', 'section',
            'sale_date', 'total_amount', 'paid_amount', 'due_amount', 'payment_mode',
            'status', 'created_at',
        ]


class AdmissionQuerySerializer(serializers.ModelSerializer):
    fee_structure = serializers.SerializerMethodField()
    
    class Meta:
        model = AdmissionQuery
        fields = '__all__'
        read_only_fields = ['id', 'query_date', 'updated_at', 'created_by']
    
    def get_fee_structure(self, obj):
        """Get annual fee structure for selected class and type"""
        from apps.fees.views import get_class_fee_amounts

        fee_amounts = get_class_fee_amounts(obj.class_id, obj.session, type=obj.type)

        result = []
        for fee in fee_amounts:
            annual_total = (
                fee.april + fee.may + fee.june + fee.july +
                fee.august + fee.september + fee.october + fee.november +
                fee.december + fee.january + fee.february + fee.march
            )
            result.append({
                'head_name': fee.head_name,
                'annual_amount': float(annual_total),
                'monthly_breakdown': {
                    'april': float(fee.april),
                    'may': float(fee.may),
                    'june': float(fee.june),
                    'july': float(fee.july),
                    'august': float(fee.august),
                    'september': float(fee.september),
                    'october': float(fee.october),
                    'november': float(fee.november),
                    'december': float(fee.december),
                    'january': float(fee.january),
                    'february': float(fee.february),
                    'march': float(fee.march),
                }
            })

        return result


class AdmissionQueryListSerializer(serializers.ModelSerializer):
    registration_paid = serializers.SerializerMethodField()
    class_name = serializers.CharField(source='class_id.class_name', read_only=True)

    class Meta:
        model = AdmissionQuery
        fields = [
            'id', 'student_name', 'father_name', 'father_mobile',
            'class_name', 'session', 'status', 'adm_status', 'source_of_information',
            'query_date', 'follow_up_date', 'registration_paid', 'date_of_birth', 'gender'
        ]
    
    def get_registration_paid(self, obj):
        """Check if registration fee is paid"""
        return FeePaid.objects.filter(stu_id=obj.id, type='EXTRA').exists()


class FeePaidSerializer(serializers.ModelSerializer):
    class Meta:
        model = FeePaid
        fields = '__all__'
        read_only_fields = ['id', 'rec_no', 'created_at']


class StudentFeeHeadMonthDiscountSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentFeeHeadMonthDiscount
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class ExpenseHeadSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExpenseHead
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class ExpenseSubheadSerializer(serializers.ModelSerializer):
    head_name = serializers.CharField(source='head.name', read_only=True)

    class Meta:
        model = ExpenseSubhead
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class ExpenseAccountSerializer(serializers.ModelSerializer):
    balance = serializers.SerializerMethodField()

    class Meta:
        model = ExpenseAccount
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    def get_balance(self, obj):
        spent = obj.expenses.aggregate(total=Sum('amount'))['total'] or 0
        return float(obj.opening_balance) - float(spent)


class DailyExpenseSerializer(serializers.ModelSerializer):
    head_name = serializers.CharField(source='head.name', read_only=True)
    subhead_name = serializers.CharField(source='subhead.name', read_only=True, default=None)
    account_name = serializers.CharField(source='account.name', read_only=True)

    class Meta:
        model = DailyExpense
        fields = '__all__'
        read_only_fields = ['id', 'created_at']
