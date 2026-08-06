from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path('login/', views.LoginView.as_view(), name='login'),
    path('logout/', views.LogoutView.as_view(), name='logout'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('profile/', views.ProfileView.as_view(), name='profile'),
    path('menus/', views.EffectiveMenusView.as_view(), name='effective-menus'),

    # Teacher App
    path('teacher-login/', views.TeacherLoginView.as_view(), name='teacher-login'),
    path('teacher/me/', views.TeacherProfileView.as_view(), name='teacher-me'),
    path('teacher/leave-types/', views.TeacherLeaveTypeListView.as_view(), name='teacher-leave-types'),
    path('teacher/leaves/', views.TeacherLeaveView.as_view(), name='teacher-leaves'),
    path('teacher/timetable/', views.TeacherTimetableView.as_view(), name='teacher-timetable'),
    path('change-password/', views.ChangePasswordView.as_view(), name='change-password'),

    # Student App
    path('student/timetable/', views.StudentTimetableView.as_view(), name='student-timetable'),

    # Session management
    path('sessions/', views.SessionListView.as_view(), name='session-list'),
    path('change-session/', views.ChangeSessionView.as_view(), name='change-session'),
    
    # Get school code from username/email (for login page)
    path('get-school-code/', views.GetSchoolCodeView.as_view(), name='get-school-code'),

    # Generic users (Super Admin creates; school admin lists own-school users)
    path('users/', views.UserListCreateView.as_view(), name='user-list-create'),
    path('users/create/', views.SuperAdminCreateUserView.as_view(), name='user-create-rbac'),
    path('users/rbac-list/', views.SuperAdminUserListView.as_view(), name='user-rbac-list'),
    path('users/<int:pk>/', views.UserDetailView.as_view(), name='user-detail'),
    path('users/<int:pk>/toggle-active/', views.UserToggleActiveView.as_view(), name='user-toggle-active'),
    path('users/<int:pk>/manage/', views.SuperAdminUserManageView.as_view(), name='user-manage'),

    # Super Admin: create / list school admins
    path('school-admins/', views.SchoolAdminListCreateView.as_view(), name='school-admin-list-create'),
    path('school-admins/<int:pk>/', views.SchoolAdminDetailView.as_view(), name='school-admin-detail'),
    path('school-admins/<int:pk>/reset-password/', views.ResetSchoolAdminPasswordView.as_view(), name='school-admin-reset-password'),
]
