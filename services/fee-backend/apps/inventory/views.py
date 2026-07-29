from django.db import transaction as db_transaction
from django.db.models import F, Q, Sum
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from utils.permissions import IsSchoolAdmin, IsSchoolStaff
from .models import BookCategory, BookAuthor, BookPublisher, InventoryBook, StockTransaction
from .serializers import (
    BookCategorySerializer, BookAuthorSerializer, BookPublisherSerializer,
    InventoryBookSerializer, StockTransactionSerializer,
)


def _user_display(user):
    return getattr(user, 'full_name', '') or getattr(user, 'email', '')


# ── Masters: Category / Author / Publisher ──────────────────────────────────
class BookCategoryListCreateView(generics.ListCreateAPIView):
    serializer_class = BookCategorySerializer
    permission_classes = [IsSchoolStaff]
    pagination_class = None
    queryset = BookCategory.objects.all()


class BookCategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookCategorySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = BookCategory.objects.all()


class BookAuthorListCreateView(generics.ListCreateAPIView):
    serializer_class = BookAuthorSerializer
    permission_classes = [IsSchoolStaff]
    pagination_class = None
    queryset = BookAuthor.objects.all()


class BookAuthorDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookAuthorSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = BookAuthor.objects.all()


class BookPublisherListCreateView(generics.ListCreateAPIView):
    serializer_class = BookPublisherSerializer
    permission_classes = [IsSchoolStaff]
    pagination_class = None
    queryset = BookPublisher.objects.all()


class BookPublisherDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookPublisherSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = BookPublisher.objects.all()


# ── Books ─────────────────────────────────────────────────────────────────
class InventoryBookListCreateView(generics.ListCreateAPIView):
    """GET also powers the Inventory/Stock/Low-Stock/Out-of-Stock reports via
    ?stock_status=low_stock|out_of_stock — no separate report endpoints needed."""
    serializer_class = InventoryBookSerializer
    permission_classes = [IsSchoolStaff]
    pagination_class = None
    queryset = InventoryBook.objects.select_related('author', 'category', 'publisher').all()

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get('search'):
            s = params['search']
            qs = qs.filter(Q(title__icontains=s) | Q(isbn__icontains=s) | Q(book_code__icontains=s))
        if params.get('category'):
            qs = qs.filter(category_id=params['category'])
        if params.get('author'):
            qs = qs.filter(author_id=params['author'])
        if params.get('publisher'):
            qs = qs.filter(publisher_id=params['publisher'])
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        stock_status = params.get('stock_status')
        if stock_status == 'low_stock':
            qs = qs.filter(available_quantity__gt=0, available_quantity__lte=F('reorder_level'))
        elif stock_status == 'out_of_stock':
            qs = qs.filter(available_quantity__lte=0)
        return qs

    def perform_create(self, serializer):
        qty = serializer.validated_data.pop('initial_quantity', 0)
        book = serializer.save(total_quantity=qty, available_quantity=qty)
        if qty > 0:
            StockTransaction.objects.create(
                book=book, transaction_type='IN', quantity=qty, remarks='Initial stock',
                user=self.request.user.id, user_name=_user_display(self.request.user),
            )


class InventoryBookDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = InventoryBookSerializer
    permission_classes = [IsSchoolStaff]
    queryset = InventoryBook.objects.select_related('author', 'category', 'publisher').all()


# ── Dashboard ─────────────────────────────────────────────────────────────
class InventoryDashboardView(APIView):
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        books = InventoryBook.objects.all()
        available_stock = books.aggregate(total=Sum('available_quantity'))['total'] or 0
        return Response({
            'total_books': books.count(),
            'total_categories': BookCategory.objects.filter(status=True).count(),
            'total_authors': BookAuthor.objects.filter(status=True).count(),
            'total_publishers': BookPublisher.objects.filter(status=True).count(),
            'available_stock': available_stock,
            'low_stock_books': books.filter(available_quantity__gt=0, available_quantity__lte=F('reorder_level')).count(),
            'out_of_stock_books': books.filter(available_quantity__lte=0).count(),
        })


# ── Stock transactions (Stock In / Out / Adjustment + history) ──────────────
class StockTransactionListCreateView(APIView):
    """GET also powers the Purchase Report (?transaction_type=IN) and
    Sales/Issue Report (?transaction_type=OUT) — no separate endpoints needed."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        qs = StockTransaction.objects.select_related('book').all()
        params = request.query_params
        if params.get('book'):
            qs = qs.filter(book_id=params['book'])
        if params.get('transaction_type'):
            qs = qs.filter(transaction_type=params['transaction_type'])
        if params.get('from_date'):
            qs = qs.filter(date__gte=params['from_date'])
        if params.get('to_date'):
            qs = qs.filter(date__lte=params['to_date'])
        if params.get('search'):
            s = params['search']
            qs = qs.filter(Q(book__title__icontains=s) | Q(book__isbn__icontains=s) | Q(book__book_code__icontains=s))
        return Response(StockTransactionSerializer(qs[:1000], many=True).data)

    def post(self, request):
        book_id = request.data.get('book')
        ttype = request.data.get('transaction_type')
        remarks = request.data.get('remarks', '')
        date = request.data.get('date') or timezone.now().date()

        if ttype not in dict(StockTransaction.TYPE_CHOICES):
            return Response({'detail': 'Invalid transaction_type. Must be IN, OUT or ADJUSTMENT.'}, status=status.HTTP_400_BAD_REQUEST)
        if not book_id:
            return Response({'detail': 'book is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            qty = int(request.data.get('quantity'))
        except (TypeError, ValueError):
            return Response({'detail': 'quantity must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            book = InventoryBook.objects.get(id=book_id)
        except InventoryBook.DoesNotExist:
            return Response({'detail': 'Book not found.'}, status=status.HTTP_404_NOT_FOUND)

        if ttype in ('IN', 'OUT') and qty <= 0:
            return Response({'detail': 'quantity must be greater than 0 for Stock In/Out.'}, status=status.HTTP_400_BAD_REQUEST)
        if ttype == 'ADJUSTMENT' and qty == 0:
            return Response({'detail': 'Adjustment quantity cannot be 0 — use a positive delta to increase stock, negative to decrease.'}, status=status.HTTP_400_BAD_REQUEST)

        with db_transaction.atomic():
            book = InventoryBook.objects.select_for_update().get(id=book.id)
            if ttype == 'IN':
                book.total_quantity += qty
                book.available_quantity += qty
            elif ttype == 'OUT':
                if qty > book.available_quantity:
                    return Response({'detail': f'Insufficient stock. Available: {book.available_quantity}'}, status=status.HTTP_400_BAD_REQUEST)
                book.available_quantity -= qty
            else:  # ADJUSTMENT
                new_available = book.available_quantity + qty
                if new_available < 0:
                    return Response({'detail': f'Adjustment would make available quantity negative (current: {book.available_quantity}).'}, status=status.HTTP_400_BAD_REQUEST)
                book.available_quantity = new_available
            book.save(update_fields=['total_quantity', 'available_quantity', 'updated_at'])

            txn = StockTransaction.objects.create(
                book=book, transaction_type=ttype, quantity=qty, date=date,
                user=request.user.id, user_name=_user_display(request.user), remarks=remarks,
            )

        return Response(StockTransactionSerializer(txn).data, status=status.HTTP_201_CREATED)
