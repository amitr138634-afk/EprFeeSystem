from django.urls import path

from . import views

urlpatterns = [
    path('menus/', views.MenuListView.as_view(), name='rbac-menu-list'),
    path('menus/tree/', views.MenuTreeView.as_view(), name='rbac-menu-tree'),
    path('roles/', views.RoleListCreateView.as_view(), name='rbac-role-list'),
    path('roles/<int:pk>/', views.RoleDetailView.as_view(), name='rbac-role-detail'),
    path('roles/grid/', views.RoleMenuPermissionGridView.as_view(), name='rbac-role-grid'),
]
