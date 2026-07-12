from django.urls import path

from . import views

urlpatterns = [
    # Masters
    path('authors/', views.AuthorListCreateView.as_view()),
    path('authors/<int:pk>/', views.AuthorDetailView.as_view()),
    path('publishers/', views.PublisherListCreateView.as_view()),
    path('publishers/<int:pk>/', views.PublisherDetailView.as_view()),
    path('categories/', views.CategoryListCreateView.as_view()),
    path('categories/<int:pk>/', views.CategoryDetailView.as_view()),
    path('languages/', views.LanguageListCreateView.as_view()),
    path('languages/<int:pk>/', views.LanguageDetailView.as_view()),
    path('racks/', views.RackListCreateView.as_view()),
    path('racks/<int:pk>/', views.RackDetailView.as_view()),

    # Catalog
    path('books/', views.BookListCreateView.as_view()),
    path('books/<int:pk>/', views.BookDetailView.as_view()),
    path('copies/', views.BookCopyListCreateView.as_view()),
    path('copies/<int:pk>/', views.BookCopyDetailView.as_view()),

    # Members
    path('members/', views.MemberListCreateView.as_view()),
    path('members/<int:pk>/', views.MemberDetailView.as_view()),
    path('member-search/', views.MemberSearchView.as_view()),

    # Policy
    path('policies/', views.PolicyListCreateView.as_view()),
    path('policies/<int:pk>/', views.PolicyDetailView.as_view()),

    # Circulation
    path('issues/', views.IssueListView.as_view()),
    path('issue/', views.IssueBookView.as_view()),
    path('return/', views.ReturnBookView.as_view()),
    path('renew/', views.RenewBookView.as_view()),
    path('mark-lost/', views.MarkLostView.as_view()),

    # Fines
    path('fines/', views.FineListView.as_view()),
    path('fines/<int:pk>/pay/', views.FinePayView.as_view()),
    path('fines/<int:pk>/waive/', views.FineWaiveView.as_view()),

    # Reservations
    path('reservations/', views.ReservationListCreateView.as_view()),
    path('reservations/<int:pk>/', views.ReservationDetailView.as_view()),

    # E-Books
    path('ebooks/', views.EbookListCreateView.as_view()),
    path('ebooks/<int:pk>/', views.EbookDetailView.as_view()),

    # Reports
    path('reports/', views.ReportView.as_view()),
]
