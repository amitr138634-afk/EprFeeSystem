from django.urls import path

from . import views

urlpatterns = [
    path('chat/', views.CopilotChatView.as_view(), name='copilot-chat'),
    path('confirm/', views.CopilotConfirmView.as_view(), name='copilot-confirm'),
]
