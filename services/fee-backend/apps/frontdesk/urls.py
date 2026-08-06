from django.urls import path
from . import views

urlpatterns = [
    path('visitors/', views.VisitorListCreateView.as_view(), name='visitor-list'),
    path('visitors/<int:pk>/', views.VisitorDetailView.as_view(), name='visitor-detail'),
    path('short-leaves/', views.ShortLeaveListCreateView.as_view(), name='short-leave-list'),
    path('short-leaves/<int:pk>/', views.ShortLeaveDetailView.as_view(), name='short-leave-detail'),
    path('short-leaves/<int:pk>/action/', views.ShortLeaveApproveView.as_view(), name='short-leave-action'),
    path('feedbacks/', views.FeedbackListCreateView.as_view(), name='feedback-list'),
    path('feedbacks/<int:pk>/', views.FeedbackDetailView.as_view(), name='feedback-detail'),
    path('authorised-persons/', views.AuthorisedPersonListCreateView.as_view(), name='authorised-person-list'),
    path('authorised-persons/<int:pk>/', views.AuthorisedPersonDetailView.as_view(), name='authorised-person-detail'),
    path('hrm-letters/', views.HRMLetterListCreateView.as_view(), name='hrm-letter-list'),
    path('hrm-letters/<int:pk>/', views.HRMLetterDetailView.as_view(), name='hrm-letter-detail'),
    path('hrm-candidates/', views.HRMCandidateListCreateView.as_view(), name='hrm-candidate-list'),
    path('hrm-candidates/<int:pk>/', views.HRMCandidateDetailView.as_view(), name='hrm-candidate-detail'),
    path('enquiry-dashboard/', views.EnquiryDashboardView.as_view(), name='enquiry-dashboard'),
    path('half-day/', views.HalfDayRecordListCreateView.as_view(), name='half-day-list'),
    path('half-day/<int:pk>/', views.HalfDayRecordDetailView.as_view(), name='half-day-detail'),
    path('half-day-requests/', views.HalfDayRequestListView.as_view(), name='half-day-request-list'),
    path('half-day-requests/<int:pk>/action/', views.HalfDayRequestApproveView.as_view(), name='half-day-request-action'),
    path('half-day-requests/my/', views.MyHalfDayRequestsView.as_view(), name='my-half-day-requests'),
    path('half-day/history/', views.StudentHalfDayHistoryView.as_view(), name='student-half-day-history'),
]
