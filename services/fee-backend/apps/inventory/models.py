from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


class BookCategory(models.Model):
    name = models.CharField(max_length=120, unique=True)
    description = models.CharField(max_length=255, blank=True)
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'inv_category'
        ordering = ['name']

    def __str__(self):
        return self.name


class BookAuthor(models.Model):
    name = models.CharField(max_length=150, unique=True)
    bio = models.CharField(max_length=500, blank=True)
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'inv_author'
        ordering = ['name']

    def __str__(self):
        return self.name


class BookPublisher(models.Model):
    name = models.CharField(max_length=150, unique=True)
    address = models.CharField(max_length=255, blank=True)
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'inv_publisher'
        ordering = ['name']

    def __str__(self):
        return self.name


class InventoryBook(models.Model):
    """Standalone book-inventory catalog (separate from apps.fees' Book/BookSet,
    which is the admission-time class-textbook-bundle sale flow)."""
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive')]

    book_code = models.CharField(max_length=20, unique=True, editable=False)  # auto: BK-000001
    isbn = models.CharField(max_length=20, unique=True, db_index=True)
    title = models.CharField(max_length=255)
    author = models.ForeignKey(BookAuthor, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    category = models.ForeignKey(BookCategory, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    publisher = models.ForeignKey(BookPublisher, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    language = models.CharField(max_length=50, blank=True)
    edition = models.CharField(max_length=50, blank=True)

    purchase_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    selling_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])

    total_quantity = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    available_quantity = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    reorder_level = models.IntegerField(default=5, validators=[MinValueValidator(0)])  # low-stock threshold

    rack_location = models.CharField(max_length=100, blank=True)
    description = models.TextField(blank=True)
    cover_image = models.ImageField(upload_to='inventory/covers/', null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'inv_book'
        ordering = ['title']

    def __str__(self):
        return f'{self.title} ({self.book_code})'

    def save(self, *args, **kwargs):
        if not self.book_code:
            last = InventoryBook.objects.order_by('-id').first()
            next_id = (last.id + 1) if last else 1
            self.book_code = f'BK-{next_id:06d}'
        super().save(*args, **kwargs)


class StockTransaction(models.Model):
    """Stock ledger. `quantity` is a positive magnitude for IN/OUT (direction
    implied by transaction_type); for ADJUSTMENT it's a signed delta applied
    directly to available_quantity (e.g. -2 for damaged copies found)."""
    TYPE_CHOICES = [('IN', 'Stock In'), ('OUT', 'Stock Out'), ('ADJUSTMENT', 'Adjustment')]

    book = models.ForeignKey(InventoryBook, on_delete=models.CASCADE, related_name='stock_transactions')
    transaction_type = models.CharField(max_length=12, choices=TYPE_CHOICES)
    quantity = models.IntegerField()
    date = models.DateField(default=timezone.now)
    user = models.IntegerField(null=True, blank=True)
    user_name = models.CharField(max_length=200, blank=True)
    remarks = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'inv_stock_transaction'
        ordering = ['-date', '-id']
        indexes = [
            models.Index(fields=['book', 'transaction_type']),
            models.Index(fields=['date']),
        ]

    def __str__(self):
        return f'{self.transaction_type} {self.quantity} · {self.book_id}'
