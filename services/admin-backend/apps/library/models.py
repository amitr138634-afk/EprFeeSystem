"""Library Management — all tables namespaced `lib_*` (the shared tenant DB
already has fee-backend's `books`/`book_sales`, which are a SEPARATE module).

Tenant-routed (app label NOT in CENTRAL_APPS): every row lives in the school's
own DB. Members link to the existing `students`/`staff` tables by plain integer
id only (no FK, no change to those tables) — the proven cross-entity convention
used across this codebase. `LibraryMember` is the single integration anchor;
everything else FKs to it.
"""
from django.db import models

MEMBER_TYPE_CHOICES = [('student', 'Student'), ('staff', 'Staff')]
MEMBER_STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive'), ('blocked', 'Blocked')]
COPY_STATUS_CHOICES = [
    ('available', 'Available'), ('issued', 'Issued'), ('reserved', 'Reserved'),
    ('lost', 'Lost'), ('damaged', 'Damaged'), ('withdrawn', 'Withdrawn'),
]
ISSUE_STATUS_CHOICES = [
    ('issued', 'Issued'), ('returned', 'Returned'), ('overdue', 'Overdue'), ('lost', 'Lost'),
]
FINE_TYPE_CHOICES = [('overdue', 'Overdue'), ('lost', 'Lost'), ('damaged', 'Damaged')]
FINE_STATUS_CHOICES = [('pending', 'Pending'), ('partial', 'Partial'), ('paid', 'Paid'), ('waived', 'Waived')]
RESERVATION_STATUS_CHOICES = [
    ('waiting', 'Waiting'), ('available', 'Available'), ('fulfilled', 'Fulfilled'),
    ('cancelled', 'Cancelled'), ('expired', 'Expired'),
]
LOST_CHARGE_MODE_CHOICES = [
    ('flat', 'Flat amount'), ('copy_price', 'Copy price'), ('multiple_of_price', 'Multiple of price'),
]


# ── Masters ──────────────────────────────────────────────────────────────────
class Author(models.Model):
    name = models.CharField(max_length=150, unique=True)
    bio = models.TextField(blank=True)
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_author'
        ordering = ['name']

    def __str__(self):
        return self.name


class Publisher(models.Model):
    name = models.CharField(max_length=150, unique=True)
    address = models.CharField(max_length=255, blank=True)
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_publisher'
        ordering = ['name']

    def __str__(self):
        return self.name


class Category(models.Model):
    name = models.CharField(max_length=120, unique=True)
    parent = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='children')
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_category'
        ordering = ['name']

    def __str__(self):
        return self.name


class Language(models.Model):
    name = models.CharField(max_length=80, unique=True)
    code = models.CharField(max_length=10, blank=True)
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_language'
        ordering = ['name']

    def __str__(self):
        return self.name


class Rack(models.Model):
    name = models.CharField(max_length=80, unique=True)
    location = models.CharField(max_length=120, blank=True)
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_rack'
        ordering = ['name']

    def __str__(self):
        return self.name


# ── Catalog ──────────────────────────────────────────────────────────────────
class Book(models.Model):
    """Bibliographic record (one per title/edition)."""
    title = models.CharField(max_length=255)
    subtitle = models.CharField(max_length=255, blank=True)
    isbn = models.CharField(max_length=20, blank=True, db_index=True)
    author = models.ForeignKey(Author, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    publisher = models.ForeignKey(Publisher, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    language = models.ForeignKey(Language, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    edition = models.CharField(max_length=50, blank=True)
    publication_year = models.IntegerField(null=True, blank=True)
    cover_image = models.ImageField(upload_to='library/covers/', null=True, blank=True)
    description = models.TextField(blank=True)
    default_rack = models.ForeignKey(Rack, on_delete=models.SET_NULL, null=True, blank=True, related_name='books')
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_book'
        ordering = ['title']

    def __str__(self):
        return self.title


class BookCopy(models.Model):
    """Physical copy — the unit that circulates. accession_no is the barcode."""
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name='copies')
    accession_no = models.CharField(max_length=50, unique=True)
    rack = models.ForeignKey(Rack, on_delete=models.SET_NULL, null=True, blank=True, related_name='copies')
    status = models.CharField(max_length=12, choices=COPY_STATUS_CHOICES, default='available')
    acquired_date = models.DateField(null=True, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_book_copy'
        ordering = ['accession_no']

    def __str__(self):
        return f'{self.accession_no} ({self.book_id})'


# ── Member abstraction (the single seam to students/staff) ───────────────────
class LibraryMember(models.Model):
    """A library card. `member_id` is a plain int → students.id / staff.id; the
    member's name/code are snapshotted so history survives upstream edits."""
    member_type = models.CharField(max_length=12, choices=MEMBER_TYPE_CHOICES)
    member_id = models.IntegerField()                 # students.id or staff.id
    card_no = models.CharField(max_length=40, unique=True)
    member_name = models.CharField(max_length=150)    # snapshot
    member_code = models.CharField(max_length=50, blank=True)  # admission_no / employee_id snapshot
    status = models.CharField(max_length=10, choices=MEMBER_STATUS_CHOICES, default='active')
    joined_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_member'
        unique_together = [('member_type', 'member_id')]
        ordering = ['member_name']

    def __str__(self):
        return f'{self.card_no} · {self.member_name}'


# ── Fine policy (per member type) ────────────────────────────────────────────
class LibraryPolicy(models.Model):
    member_type = models.CharField(max_length=12, choices=MEMBER_TYPE_CHOICES, unique=True)
    loan_period_days = models.IntegerField(default=14)
    max_renewals = models.IntegerField(default=1)
    grace_days = models.IntegerField(default=0)
    fine_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    max_fine = models.DecimalField(max_digits=10, decimal_places=2, default=0)  # 0 = no cap
    lost_charge_mode = models.CharField(max_length=20, choices=LOST_CHARGE_MODE_CHOICES, default='copy_price')
    lost_charge_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    max_books_allowed = models.IntegerField(default=3)
    block_on_pending_fine = models.DecimalField(max_digits=10, decimal_places=2, default=0)  # 0 = don't block
    status = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_policy'

    def __str__(self):
        return f'Policy[{self.member_type}]'


# ── Circulation ──────────────────────────────────────────────────────────────
class BookIssue(models.Model):
    member = models.ForeignKey(LibraryMember, on_delete=models.PROTECT, related_name='issues')
    book_copy = models.ForeignKey(BookCopy, on_delete=models.PROTECT, related_name='issues')
    member_name = models.CharField(max_length=150)    # snapshot
    member_code = models.CharField(max_length=50, blank=True)
    issue_date = models.DateField()
    due_date = models.DateField()
    return_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=ISSUE_STATUS_CHOICES, default='issued')
    renew_count = models.IntegerField(default=0)
    issued_by = models.IntegerField(null=True, blank=True)    # user id
    returned_by = models.IntegerField(null=True, blank=True)  # user id
    session = models.CharField(max_length=10, blank=True)     # label only
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_issue'
        ordering = ['-issue_date', '-id']
        indexes = [
            models.Index(fields=['status', 'due_date']),
            models.Index(fields=['book_copy']),
            models.Index(fields=['member']),
        ]

    def __str__(self):
        return f'Issue#{self.id} copy={self.book_copy_id} member={self.member_id}'


class Fine(models.Model):
    issue = models.OneToOneField(BookIssue, on_delete=models.CASCADE, related_name='fine')
    member = models.ForeignKey(LibraryMember, on_delete=models.PROTECT, related_name='fines')
    fine_type = models.CharField(max_length=10, choices=FINE_TYPE_CHOICES, default='overdue')
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    waived_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    status = models.CharField(max_length=10, choices=FINE_STATUS_CHOICES, default='pending')
    computed_on = models.DateField(null=True, blank=True)
    created_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lib_fine'
        indexes = [models.Index(fields=['status'])]

    def __str__(self):
        return f'Fine#{self.id} issue={self.issue_id} {self.amount}'


class FinePayment(models.Model):
    fine = models.ForeignKey(Fine, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    mode = models.CharField(max_length=20, default='cash')
    receipt_no = models.CharField(max_length=50, blank=True)
    collected_by = models.IntegerField(null=True, blank=True)
    paid_on = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'lib_fine_payment'

    def __str__(self):
        return f'Payment#{self.id} fine={self.fine_id} {self.amount}'


# ── Reservation ──────────────────────────────────────────────────────────────
class Reservation(models.Model):
    member = models.ForeignKey(LibraryMember, on_delete=models.CASCADE, related_name='reservations')
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name='reservations')
    queue_no = models.IntegerField(default=0)
    status = models.CharField(max_length=10, choices=RESERVATION_STATUS_CHOICES, default='waiting')
    reserved_on = models.DateTimeField(auto_now_add=True)
    notified_on = models.DateTimeField(null=True, blank=True)
    expires_on = models.DateField(null=True, blank=True)

    class Meta:
        db_table = 'lib_reservation'
        ordering = ['book', 'queue_no']
        indexes = [models.Index(fields=['book', 'status', 'queue_no'])]

    def __str__(self):
        return f'Reserve#{self.id} book={self.book_id} member={self.member_id} #{self.queue_no}'


# ── Digital library ──────────────────────────────────────────────────────────
class Ebook(models.Model):
    title = models.CharField(max_length=255)
    book = models.ForeignKey(Book, on_delete=models.SET_NULL, null=True, blank=True, related_name='ebooks')
    file = models.FileField(upload_to='library/ebooks/')
    file_format = models.CharField(max_length=20, blank=True)  # pdf/epub
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True, related_name='ebooks')
    # Permission: comma-separated member types allowed (blank = all); is_public bypasses.
    allowed_member_types = models.CharField(max_length=50, blank=True)
    is_public = models.BooleanField(default=True)
    status = models.BooleanField(default=True)
    uploaded_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'lib_ebook'
        ordering = ['title']

    def __str__(self):
        return self.title


class EbookAccessLog(models.Model):
    ebook = models.ForeignKey(Ebook, on_delete=models.CASCADE, related_name='access_logs')
    member = models.ForeignKey(LibraryMember, on_delete=models.SET_NULL, null=True, blank=True, related_name='ebook_access')
    accessed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'lib_ebook_access_log'

    def __str__(self):
        return f'Access ebook={self.ebook_id} member={self.member_id}'
