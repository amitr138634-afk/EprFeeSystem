"""Student-app authentication.

Students are rows in the tenant `students` table (plain username/password,
generated on demand from the student profile) — NOT central `User` rows.
Mirrors utils/teacher_auth.py's pattern: the JWT carries a
`principal='student'` marker plus student/school/session claims, and this
auth class rebuilds a lightweight, in-memory principal from those claims (no
DB lookup on every request). TenantMiddleware / ActiveSessionMiddleware
already read the school_id / session claims directly, so tenant + active-
session routing works unchanged for student tokens too.

IMPORTANT: this extends TeacherJWTAuthentication (not JWTAuthentication
directly) and must be the ONLY entry in DEFAULT_AUTHENTICATION_CLASSES,
replacing the standalone TeacherJWTAuthentication entry. DRF calls
`.authenticate()` on authenticators in list order and stops at the first
one that returns non-None OR raises — it does NOT fall through to the next
entry on a raised exception. Two independent classes, each separately
falling through to `super().get_user()` (central-User lookup) for anything
they don't recognise, would mean whichever is listed first "wins" every
request: for a token it doesn't recognise, it hits the central-User
fallback and raises (no `user_id` claim on a teacher/student token),
and DRF never gets to try the other class. Chaining
(StudentJWTAuthentication -> TeacherJWTAuthentication -> JWTAuthentication)
makes a single `.authenticate()` call correctly check student, then
teacher, then central-User in order.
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
