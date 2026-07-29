from django.urls import path
from . import views

urlpatterns = [
    path('dashboard/', views.InventoryDashboardView.as_view(), name='inventory-dashboard'),

    path('categories/', views.BookCategoryListCreateView.as_view(), name='inv-category-list'),
    path('categories/<int:pk>/', views.BookCategoryDetailView.as_view(), name='inv-category-detail'),

    path('authors/', views.BookAuthorListCreateView.as_view(), name='inv-author-list'),
    path('authors/<int:pk>/', views.BookAuthorDetailView.as_view(), name='inv-author-detail'),

    path('publishers/', views.BookPublisherListCreateView.as_view(), name='inv-publisher-list'),
    path('publishers/<int:pk>/', views.BookPublisherDetailView.as_view(), name='inv-publisher-detail'),

    path('books/', views.InventoryBookListCreateView.as_view(), name='inv-book-list'),
    path('books/<int:pk>/', views.InventoryBookDetailView.as_view(), name='inv-book-detail'),

    path('stock-transactions/', views.StockTransactionListCreateView.as_view(), name='inv-stock-transaction-list'),
]
