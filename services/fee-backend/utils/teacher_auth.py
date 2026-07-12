"""Teacher-app authentication.

Teachers are rows in the tenant `staff` table (plain username/password) — NOT
central `User` rows. So their JWT carries a `principal='teacher'` marker plus
staff/school/session claims, and this auth class rebuilds a lightweight,
in-memory principal from those claims (no DB User lookup). The existing
TenantMiddleware / ActiveSessionMiddleware already read the school_id / session
claims directly, so tenant + active-session routing works unchanged.
"""
from rest_framework.permissions import BasePermission
from rest_framework_simplejwt.authentication import JWTAuthentication


class TeacherPrincipal:
    """Synthetic request.user for a teacher token (not persisted)."""
    is_authenticated = True
    is_anonymous = False
    is_active = True

    def __init__(self, *, staff_id, school_id, full_name='', username='', employee_id='', school_name=''):
        self.id = staff_id            # records that read request.user.id get the staff id
        self.pk = staff_id
        self.staff_id = staff_id
        self.school_id = school_id
        self.school_name = school_name
        self.full_name = full_name
        self.username = username
        self.employee_id = employee_id
        self.role = 'staff'           # so reused IsSchoolStaff endpoints accept the token
        self.is_teacher = True

    def __str__(self):
        return f'Teacher({self.username})'


class TeacherJWTAuthentication(JWTAuthentication):
    """Resolves teacher tokens to a TeacherPrincipal; defers everything else to
    the normal (central-User) JWT auth."""

    def get_user(self, validated_token):
        if validated_token.get('principal') == 'teacher':
            return TeacherPrincipal(
                staff_id=validated_token.get('staff_id'),
                school_id=validated_token.get('school_id'),
                school_name=validated_token.get('school_name', ''),
                full_name=validated_token.get('full_name', ''),
                username=validated_token.get('username', ''),
                employee_id=validated_token.get('employee_id', ''),
            )
        return super().get_user(validated_token)


class IsTeacher(BasePermission):
    def has_permission(self, request, view):
        return bool(getattr(request.user, 'is_teacher', False))
