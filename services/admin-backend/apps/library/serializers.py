from rest_framework import serializers

from .models import (
    Author, Publisher, Category, Language, Rack,
    Book, BookCopy, LibraryMember, LibraryPolicy,
    BookIssue, Fine, FinePayment, Reservation, Ebook,
)
from .services.members import resolve_member


# ── Masters ──────────────────────────────────────────────────────────────────
class AuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Author
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class PublisherSerializer(serializers.ModelSerializer):
    class Meta:
        model = Publisher
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class CategorySerializer(serializers.ModelSerializer):
    parent_name = serializers.CharField(source='parent.name', read_only=True)

    class Meta:
        model = Category
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class LanguageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Language
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class RackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Rack
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


# ── Catalog ──────────────────────────────────────────────────────────────────
class BookSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.name', read_only=True)
    publisher_name = serializers.CharField(source='publisher.name', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    language_name = serializers.CharField(source='language.name', read_only=True)
    copies_count = serializers.SerializerMethodField()
    available_count = serializers.SerializerMethodField()

    class Meta:
        model = Book
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_copies_count(self, obj):
        return obj.copies.count()

    def get_available_count(self, obj):
        return obj.copies.filter(status='available').count()


class BookCopySerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source='book.title', read_only=True)
    rack_name = serializers.CharField(source='rack.name', read_only=True)

    class Meta:
        model = BookCopy
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


# ── Member ───────────────────────────────────────────────────────────────────
class LibraryMemberSerializer(serializers.ModelSerializer):
    # Live-resolved details (not stored): current name/detail/source-status.
    resolved = serializers.SerializerMethodField()

    class Meta:
        model = LibraryMember
        fields = ['id', 'member_type', 'member_id', 'card_no', 'member_name', 'member_code',
                  'status', 'joined_date', 'resolved', 'created_at']
        read_only_fields = ['id', 'card_no', 'member_name', 'member_code', 'created_at']

    def get_resolved(self, obj):
        return resolve_member(obj.member_type, obj.member_id)

    def validate(self, attrs):
        member_type = attrs.get('member_type')
        member_id = attrs.get('member_id')
        info = resolve_member(member_type, member_id)
        if info is None:
            raise serializers.ValidationError(
                {'member_id': f'No {member_type} found with id {member_id} in this school.'}
            )
        self._resolved = info
        return attrs

    def create(self, validated_data):
        from django.utils import timezone
        info = self._resolved
        validated_data['member_name'] = info['name']
        validated_data['member_code'] = info.get('code', '')
        if not validated_data.get('joined_date'):
            validated_data['joined_date'] = timezone.now().date()
        member = super().create(validated_data)
        if not member.card_no:
            member.card_no = f'LC{member.id:05d}'
            member.save(update_fields=['card_no'])
        return member


class LibraryPolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = LibraryPolicy
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


# ── Circulation / fines / reservation / ebook ────────────────────────────────
class BookIssueSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source='book_copy.book.title', read_only=True)
    accession_no = serializers.CharField(source='book_copy.accession_no', read_only=True)
    card_no = serializers.CharField(source='member.card_no', read_only=True)
    fine_amount = serializers.SerializerMethodField()

    class Meta:
        model = BookIssue
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_fine_amount(self, obj):
        fine = getattr(obj, 'fine', None)
        return float(fine.amount) if fine else 0


class FinePaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinePayment
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class FineSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source='member.member_name', read_only=True)
    card_no = serializers.CharField(source='member.card_no', read_only=True)
    book_title = serializers.CharField(source='issue.book_copy.book.title', read_only=True)
    balance = serializers.SerializerMethodField()
    payments = FinePaymentSerializer(many=True, read_only=True)

    class Meta:
        model = Fine
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_balance(self, obj):
        return float(obj.amount) - float(obj.paid_amount) - float(obj.waived_amount)


class ReservationSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source='member.member_name', read_only=True)
    card_no = serializers.CharField(source='member.card_no', read_only=True)
    book_title = serializers.CharField(source='book.title', read_only=True)

    class Meta:
        model = Reservation
        fields = '__all__'
        read_only_fields = ['id', 'queue_no', 'status', 'reserved_on', 'notified_on']


class EbookSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = Ebook
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'uploaded_by']
