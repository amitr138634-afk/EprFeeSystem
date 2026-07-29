from rest_framework import serializers
from .models import BookCategory, BookAuthor, BookPublisher, InventoryBook, StockTransaction


class BookCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = BookCategory
        fields = ['id', 'name', 'description', 'status', 'created_at', 'updated_at']


class BookAuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookAuthor
        fields = ['id', 'name', 'bio', 'status', 'created_at', 'updated_at']


class BookPublisherSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookPublisher
        fields = ['id', 'name', 'address', 'status', 'created_at', 'updated_at']


class InventoryBookSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.name', read_only=True, default='')
    category_name = serializers.CharField(source='category.name', read_only=True, default='')
    publisher_name = serializers.CharField(source='publisher.name', read_only=True, default='')
    stock_status = serializers.SerializerMethodField()
    # Only used on create — the starting stock. Quantities are otherwise
    # mutated exclusively through StockTransaction, never edited directly,
    # so the audit ledger always explains every quantity change.
    initial_quantity = serializers.IntegerField(write_only=True, required=False, min_value=0, default=0)

    class Meta:
        model = InventoryBook
        fields = [
            'id', 'book_code', 'isbn', 'title', 'author', 'author_name',
            'category', 'category_name', 'publisher', 'publisher_name',
            'language', 'edition', 'purchase_price', 'selling_price',
            'total_quantity', 'available_quantity', 'reorder_level', 'initial_quantity',
            'rack_location', 'description', 'cover_image', 'status', 'stock_status',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'book_code', 'total_quantity', 'available_quantity', 'created_at', 'updated_at']

    def get_stock_status(self, obj):
        if obj.available_quantity <= 0:
            return 'out_of_stock'
        if obj.available_quantity <= obj.reorder_level:
            return 'low_stock'
        return 'in_stock'

    def validate_isbn(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError('ISBN is required.')
        return value.strip()


class StockTransactionSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source='book.title', read_only=True)
    book_code = serializers.CharField(source='book.book_code', read_only=True)
    isbn = serializers.CharField(source='book.isbn', read_only=True)

    class Meta:
        model = StockTransaction
        fields = [
            'id', 'book', 'book_title', 'book_code', 'isbn',
            'transaction_type', 'quantity', 'date', 'user', 'user_name',
            'remarks', 'created_at',
        ]
        read_only_fields = ['id', 'user', 'user_name', 'created_at']
