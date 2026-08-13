from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User
from .serializers import (
    CustomTokenObtainPairSerializer, UserSerializer,
    CreateUserSerializer, ChangePasswordSerializer
)
from utils.permissions import IsSuperAdmin, IsSchoolAdmin
from utils.student_auth import IsStudent


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


# ---------- Student App auth (Student username/password, no central User) ----------

class StudentLoginView(APIView):
    """Student App login: School Code + Student username/password (generated
    from the student's profile in the Fee Panel — "Generate Username/
    Password"). Issues a student JWT scoped to the school's active session."""
    permission_classes = [AllowAny]

    def post(self, request):
        from apps.schools.models import School
        from apps.masters.models import Student
        from utils.tenant import register_school_database, set_current_tenant, clear_current_tenant
        from .serializers import resolve_session
        from apps.fees.views import resolve_student_class_section

        school_code = (request.data.get('school_code') or '').strip()
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''

        if not (school_code and username and password):
            return Response({'detail': 'school_code, username and password are required.'},
                            status=status.HTTP_400_BAD_REQUEST)

        # 'central' — fee-backend's CENTRAL_APPS (accounts/schools/...) always
        # route there (utils/db_router.py); 'default' is the tenant DB here,
        # unlike admin-backend where 'default' IS the central DB.
        school = School.objects.using('central').filter(code=school_code, status='active').first()
        if school is None:
            return Response({'detail': 'Invalid school code.'}, status=status.HTTP_400_BAD_REQUEST)

        alias = register_school_database(school.id)
        # This view runs before any JWT exists, so TenantMiddleware never sets
        # the thread-local tenant for it — without this, resolve_student_class_
        # section's ClassMaster/SectionMaster lookups (no FK to select_related
        # through — they resolve by matching stored id/text) would fall through
        # TenantDatabaseRouter to the 'default' central DB instead, which
        # doesn't have this tenant's tables. See TeacherLoginView for the same
        # class of bug, hit and fixed earlier.
        set_current_tenant(alias)
        try:
            student = Student.objects.using(alias).filter(username=username, status='active').first()
            if student is None or not student.password or student.password != password:
                return Response({'detail': 'Invalid username or password.'},
                                status=status.HTTP_401_UNAUTHORIZED)

            session = resolve_session(using=alias)
            class_name, section_name = resolve_student_class_section(student)
        finally:
            clear_current_tenant()

        refresh = RefreshToken()
        refresh['principal'] = 'student'
        refresh['student_id'] = student.id
        refresh['school_id'] = school.id
        refresh['school_name'] = school.name
        refresh['full_name'] = student.student_name
        refresh['username'] = student.username
        refresh['admission_no'] = student.admission_no
        if session is not None:
            refresh['session_id'] = session.id
            refresh['current_session'] = session.session_year

        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'student': {
                'id': student.id, 'full_name': student.student_name,
                'username': student.username, 'admission_no': student.admission_no,
                'roll_no': student.roll_no,
                'class_name': class_name, 'section_name': section_name,
            },
            'school': {'id': school.id, 'code': school.code, 'name': school.name},
            'current_session': ({'id': session.id, 'session_year': session.session_year}
                                if session else None),
        })


class StudentProfileView(APIView):
    """Student's own profile + current active session. Tenant context is set
    by TenantMiddleware from the token."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.masters.models import Student
        from .serializers import resolve_session
        from apps.fees.views import resolve_student_class_section
        student = Student.objects.filter(id=request.user.student_id).first()
        if student is None:
            return Response({'detail': 'Student record not found.'}, status=status.HTTP_404_NOT_FOUND)
        class_name, section_name = resolve_student_class_section(student)
        session = resolve_session()
        request_scheme = request.build_absolute_uri('/')[:-1]
        return Response({
            'student': {
                'id': student.id, 'full_name': student.student_name,
                'username': student.username, 'admission_no': student.admission_no,
                'roll_no': student.roll_no, 'class_name': class_name, 'section_name': section_name,
                'father_name': student.father_name, 'mother_name': student.mother_name,
                'father_mobile': student.father_mobile, 'mother_mobile': student.mother_mobile,
                'date_of_birth': student.date_of_birth.isoformat() if student.date_of_birth else None,
                'photo': (request_scheme + student.photo.url) if student.photo else None,
            },
            'school': {'id': request.user.school_id, 'name': getattr(request.user, 'school_name', '')},
            'current_session': ({'id': session.id, 'session_year': session.session_year}
                                if session else None),
        })


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            if not refresh_token:
                return Response({'detail': 'refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response({'detail': 'Successfully logged out.'})
        except Exception as e:
            return Response({'detail': f'Invalid token: {e}'}, status=status.HTTP_400_BAD_REQUEST)


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class EffectiveMenusView(APIView):
    """Current user's effective Fees-Panel menu tree — re-fetched on reload /
    after role/override changes. Tenant context is set by TenantMiddleware."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from django.conf import settings
        from apps.rbac_tenant.services import compute_effective_menus, can_manage_access
        menus = compute_effective_menus(request.user.id, settings.RBAC_PANEL)
        cma = can_manage_access(request.user.id, settings.RBAC_PANEL)
        # ALL panels this user has (not just this one) — powers the "Switch
        # Panel" link for a both-panels user. Own try/except: a Super Admin
        # has no tenant context, so this must fail closed to [] rather than
        # 500 (same reasoning as can_manage_access's fail-closed wrapper).
        try:
            from apps.rbac_tenant.models import UserRole
            panels = list(UserRole.objects.filter(user_id=request.user.id).values_list('panel', flat=True))
        except Exception:
            panels = []
        return Response({'menus': menus, 'can_manage_access': cma, 'panels': panels})


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        if serializer.is_valid():
            user = request.user
            if not user.check_password(serializer.validated_data['old_password']):
                return Response({'old_password': 'Wrong password.'}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(serializer.validated_data['new_password'])
            user.save()
            return Response({'detail': 'Password changed successfully.'})
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsSchoolAdmin]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CreateUserSerializer
        return UserSerializer

    def get_queryset(self):
        if self.request.user.role == 'super_admin':
            return User.objects.all().order_by('-created_at')
        qs = User.objects.filter(school_id=self.request.user.school_id).order_by('-created_at')
        # ?panel=admin|fees — used by the Fees Panel's User Menu Access page
        # so an Access-Control holder only ever sees users who actually
        # have that panel. Caller's tenant context is already their own
        # school (set by TenantMiddleware from their JWT).
        panel = self.request.query_params.get('panel')
        if panel in ('admin', 'fees'):
            from apps.rbac_tenant.models import UserRole
            candidate_ids = list(qs.values_list('id', flat=True))
            allowed_ids = set(
                UserRole.objects.filter(user_id__in=candidate_ids, panel=panel).values_list('user_id', flat=True)
            )
            qs = qs.filter(id__in=allowed_ids)
        return qs

    def perform_create(self, serializer):
        if self.request.user.role == 'school_admin':
            requested_role = serializer.validated_data.get('role', 'staff')
            if requested_role == 'super_admin':
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied('Cannot create super admin.')
            serializer.save(school_id=self.request.user.school_id)
        else:
            serializer.save()


class UserDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        if self.request.user.role == 'super_admin':
            return User.objects.all()
        return User.objects.filter(school_id=self.request.user.school_id)


# ---------- Active-session management ----------

class SessionListView(APIView):
    """List all active sessions (for the header/footer session switcher)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from .serializers import active_sessions_qs
        data = [{'id': s.id, 'session_year': s.session_year} for s in active_sessions_qs()]
        return Response(data)


class ChangeSessionView(APIView):
    """Switch the active session without logging out (re-issues the JWT)."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        session_id = request.data.get('session_id')
        if not session_id:
            return Response({'detail': 'session_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        from .serializers import resolve_session, build_session_tokens
        session = resolve_session(session_id)
        if session is None or str(session.id) != str(session_id):
            return Response({'detail': 'Session not found or inactive'}, status=status.HTTP_404_NOT_FOUND)

        tokens = build_session_tokens(request.user, session)
        return Response({
            'access': tokens['access'],
            'refresh': tokens['refresh'],
            'current_session': {'id': session.id, 'session_year': session.session_year},
        })


class GetSchoolCodeView(APIView):
    """Resolve a user's school code from their username/email (login-page dropdown)."""
    permission_classes = [AllowAny]

    def post(self, request):
        from django.db.models import Q
        identifier = request.data.get('email') or request.data.get('username')
        if not identifier:
            return Response({'detail': 'email or username is required'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(Q(email__iexact=identifier) | Q(username=identifier)).first()
        if not user or not user.school_id:
            return Response({'detail': 'User not found or no school assigned'}, status=status.HTTP_404_NOT_FOUND)

        from apps.schools.models import School
        try:
            school = School.objects.get(pk=user.school_id)
        except School.DoesNotExist:
            return Response({'detail': 'School not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'school_code': school.code, 'school_name': school.name})
