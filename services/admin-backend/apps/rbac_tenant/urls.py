from django.urls import path

from . import views

urlpatterns = [
    path('school-active-menus/', views.SchoolActiveMenuView.as_view(), name='rbac-school-active-menus'),
    path('users/<int:user_id>/menu-overrides/', views.UserMenuOverrideView.as_view(), name='rbac-user-menu-overrides'),
    path('panel-users/', views.PanelUserListView.as_view(), name='rbac-panel-users'),
]
