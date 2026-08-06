"""Student-app authentication (admin-backend side).

Mirrors services/fee-backend/utils/student_auth.py — students are rows in
the tenant `students` table (fee-backend's Student model), not central
`User` rows, and the JWT is minted by fee-backend's StudentLoginView (that's
where the student portal credentials live). This class lets admin-backend
independently validate the same token for its own student-facing endpoints
(homework/marks/notices-for-student etc., once built) — same cross-service
pattern already used for teacher JWTs (minted by admin-backend, validated by
both services).

IMPORTANT: extends TeacherJWTAuthentication and must be the ONLY entry in
DEFAULT_AUTHENTICATION_CLASSES — see this file's fee-backend twin for why
two independent (non-chained) authenticators would break teacher-token auth.
"""
from rest_framework.permissions import BasePermission
from utils.teacher_auth import TeacherJWTAuthentication


class StudentPrincipal:
    """Synthetic request.user for a student token (not persisted)."""
    is_authenticated = True
    is_anonymous = False
    is_active = True

    def __init__(self, *, student_id, school_id, full_name='', username='', admission_no='', school_name=''):
        self.id = student_id
        self.pk = student_id
        self.student_id = student_id
        self.school_id = school_id
        self.school_name = school_name
        self.full_name = full_name
        self.username = username
        self.admission_no = admission_no
        self.role = 'student'   # deliberately does NOT satisfy IsSchoolStaff/IsSchoolAdmin
        self.is_student = True

    def __str__(self):
        return f'Student({self.username})'


class StudentJWTAuthentication(TeacherJWTAuthentication):
    """Resolves student tokens to a StudentPrincipal; defers everything else
    to TeacherJWTAuthentication (teacher tokens, then central-User JWT auth)."""

    def get_user(self, validated_token):
        if validated_token.get('principal') == 'student':
            return StudentPrincipal(
                student_id=validated_token.get('student_id'),
                school_id=validated_token.get('school_id'),
                school_name=validated_token.get('school_name', ''),
                full_name=validated_token.get('full_name', ''),
                username=validated_token.get('username', ''),
                admission_no=validated_token.get('admission_no', ''),
            )
        return super().get_user(validated_token)


class IsStudent(BasePermission):
    def has_permission(self, request, view):
        return bool(getattr(request.user, 'is_student', False))
