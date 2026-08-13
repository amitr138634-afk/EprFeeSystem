from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User
from .serializers import (
    CustomTokenObtainPairSerializer, UserSerializer,
    CreateUserSerializer, ChangePasswordSerializer, CreateSchoolAdminSerializer,
    SuperAdminCreateUserSerializer,
)
from utils.permissions import IsSuperAdmin, IsSchoolAdmin
from utils.teacher_auth import IsTeacher
from utils.student_auth import IsStudent


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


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
    """Current user's effective menu tree for THIS panel — re-fetched on page
    reload / after role/override changes, so the nav stays correct without a
    fresh login. Tenant context is already set by TenantMiddleware from the JWT."""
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


# ---------- Teacher App auth (Staff username/password, no central User) ----------

class TeacherLoginView(APIView):
    """Teacher App login: School Code + Staff username/password. Any active
    staff with valid creds can log in (no role check). Issues a teacher JWT
    scoped to the school's active session."""
    permission_classes = [AllowAny]

    def post(self, request):
        from apps.schools.models import School
        from apps.staff.models import Staff
        from utils.tenant import register_school_database
        from rest_framework_simplejwt.tokens import RefreshToken
        from .serializers import resolve_session

        school_code = (request.data.get('school_code') or '').strip()
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''

        if not (school_code and username and password):
            return Response({'detail': 'school_code, username and password are required.'},
                            status=status.HTTP_400_BAD_REQUEST)

        school = School.objects.using('default').filter(code=school_code, status='active').first()
        if school is None:
            return Response({'detail': 'Invalid school code.'}, status=status.HTTP_400_BAD_REQUEST)

        alias = register_school_database(school.id)
        # select_related pulls class_assigned/section_assigned in this SAME
        # using(alias) query (a JOIN) — this view runs before any JWT exists,
        # so TenantMiddleware never sets the thread-local tenant for it; a
        # separate lazy FK lookup (staff.class_assigned.class_name below)
        # would fall through TenantDatabaseRouter to the 'default' central
        # DB instead, which doesn't have this tenant's class_master table.
        staff = (
            Staff.objects.using(alias)
            # section_assigned.section_name is itself a property that hops
            # through .section_master — that FK needs select_related too.
            # department is included for the same reason (staff.department.name
            # below is another lazy FK hop that must resolve on this same alias).
            .select_related('class_assigned', 'section_assigned', 'section_assigned__section_master', 'department')
            .filter(username=username, status='active').first()
        )
        if staff is None or staff.password != password:
            return Response({'detail': 'Invalid username or password.'},
                            status=status.HTTP_401_UNAUTHORIZED)

        session = resolve_session(using=alias)

        refresh = RefreshToken()
        refresh['principal'] = 'teacher'
        refresh['staff_id'] = staff.id
        refresh['school_id'] = school.id
        refresh['school_name'] = school.name
        refresh['full_name'] = staff.full_name
        refresh['username'] = staff.username
        refresh['employee_id'] = staff.employee_id
        if session is not None:
            refresh['session_id'] = session.id
            refresh['current_session'] = session.session_year

        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'teacher': {
                'id': staff.id, 'full_name': staff.full_name,
                'username': staff.username, 'employee_id': staff.employee_id,
                'class_assigned_id': staff.class_assigned_id,
                'class_assigned_name': staff.class_assigned.class_name if staff.class_assigned_id else None,
                'section_assigned_id': staff.section_assigned_id,
                'section_assigned_name': staff.section_assigned.section_name if staff.section_assigned_id else None,
                'department_name': staff.department.name if staff.department_id else None,
            },
            'school': {'id': school.id, 'code': school.code, 'name': school.name},
            'current_session': ({'id': session.id, 'session_year': session.session_year}
                                if session else None),
        })


class TeacherProfileView(APIView):
    """Teacher's own profile + current active session.

    GET  → full profile (read-only identity + self-editable personal/contact fields).
    PATCH → teacher updates their OWN personal/contact details. Admin-controlled
            fields (employee_id, salary, department, designation, status, joining
            date, username/password) are never editable from the app.
    Tenant context is set by TenantMiddleware from the token."""
    permission_classes = [IsTeacher]

    # Fields the teacher may edit about themselves.
    EDITABLE_FIELDS = [
        'phone', 'alternate_phone', 'email', 'blood_group',
        'address', 'city', 'state', 'pincode',
        'marital_status', 'spouse_name',
        'father_or_husband_name', 'mother_name',
        'emergency_contact_person', 'emergency_contact_number',
        'qualification',
    ]

    def _profile(self, staff):
        return {
            # read-only identity (managed by admin)
            'id': staff.id,
            'employee_id': staff.employee_id,
            'full_name': staff.full_name,
            'first_name': staff.first_name,
            'last_name': staff.last_name,
            'username': staff.username,
            'gender': staff.gender,
            'date_of_birth': staff.date_of_birth.isoformat() if staff.date_of_birth else None,
            'department': staff.department.name if staff.department_id else None,
            'designation': staff.designation.name if staff.designation_id else None,
            'staff_type': staff.staff_type,
            'joining_date': staff.joining_date.isoformat() if staff.joining_date else None,
            'status': staff.status,
            # Class Teacher assignment — drives Marks Feeding / Homework
            # access in the Teacher App (null/null = not a class teacher).
            'class_assigned_id': staff.class_assigned_id,
            'class_assigned_name': staff.class_assigned.class_name if staff.class_assigned_id else None,
            'section_assigned_id': staff.section_assigned_id,
            'section_assigned_name': staff.section_assigned.section_name if staff.section_assigned_id else None,
            # self-editable
            'email': staff.email,
            'phone': staff.phone,
            'alternate_phone': staff.alternate_phone,
            'blood_group': staff.blood_group,
            'address': staff.address,
            'city': staff.city,
            'state': staff.state,
            'pincode': staff.pincode,
            'marital_status': staff.marital_status,
            'spouse_name': staff.spouse_name,
            'father_or_husband_name': staff.father_or_husband_name,
            'mother_name': staff.mother_name,
            'emergency_contact_person': staff.emergency_contact_person,
            'emergency_contact_number': staff.emergency_contact_number,
            'qualification': staff.qualification,
        }

    def get(self, request):
        from apps.staff.models import Staff
        from .serializers import resolve_session
        staff = Staff.objects.filter(id=request.user.staff_id).first()
        if staff is None:
            return Response({'detail': 'Staff record not found.'}, status=status.HTTP_404_NOT_FOUND)
        session = resolve_session()
        return Response({
            'teacher': {
                'id': staff.id, 'full_name': staff.full_name,
                'username': staff.username, 'employee_id': staff.employee_id,
                'email': staff.email, 'phone': staff.phone,
            },
            'profile': self._profile(staff),
            'editable_fields': self.EDITABLE_FIELDS,
            'school': {'id': request.user.school_id, 'name': getattr(request.user, 'school_name', '')},
            'current_session': ({'id': session.id, 'session_year': session.session_year}
                                if session else None),
        })

    def patch(self, request):
        from apps.staff.models import Staff
        staff = Staff.objects.filter(id=request.user.staff_id).first()
        if staff is None:
            return Response({'detail': 'Staff record not found.'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        updated = []
        # Email is unique across staff — validate before assigning.
        if 'email' in data:
            email = (data.get('email') or '').strip()
            if not email:
                return Response({'email': 'Email cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
            if email.lower() != (staff.email or '').lower():
                if Staff.objects.filter(email__iexact=email).exclude(pk=staff.pk).exists():
                    return Response({'email': 'Email already in use.'}, status=status.HTTP_400_BAD_REQUEST)
                staff.email = email
                updated.append('email')

        for field in self.EDITABLE_FIELDS:
            if field == 'email' or field not in data:
                continue
            setattr(staff, field, (data.get(field) or ''))
            updated.append(field)

        if updated:
            staff.save(update_fields=updated + ['updated_at'])

        return Response({'detail': 'Profile updated.', 'profile': self._profile(staff)})


class TeacherLeaveTypeListView(APIView):
    """Leave types available for a teacher to choose when applying."""
    permission_classes = [IsTeacher]

    def get(self, request):
        from apps.staff.models import LeaveType
        types = LeaveType.objects.all().order_by('name')
        return Response([{
            'id': lt.id, 'name': lt.name, 'code': lt.code,
            'days_allowed': lt.days_allowed, 'is_paid': lt.is_paid,
        } for lt in types])


class TeacherLeaveView(APIView):
    """Teacher's own leave requests.

    GET  → this teacher's leave history (latest first).
    POST → apply for leave (always for self, always status='pending')."""
    permission_classes = [IsTeacher]

    def _serialize(self, lr):
        return {
            'id': lr.id,
            'leave_type': lr.leave_type_id,
            'leave_type_name': lr.leave_type.name if lr.leave_type_id else None,
            'from_date': lr.from_date.isoformat() if lr.from_date else None,
            'to_date': lr.to_date.isoformat() if lr.to_date else None,
            'days': (lr.to_date - lr.from_date).days + 1 if (lr.from_date and lr.to_date) else None,
            'reason': lr.reason,
            'status': lr.status,
            'created_at': lr.created_at.isoformat() if lr.created_at else None,
        }

    def get(self, request):
        from apps.staff.models import LeaveRequest
        qs = (LeaveRequest.objects.select_related('leave_type')
              .filter(staff_id=request.user.staff_id).order_by('-created_at'))
        return Response([self._serialize(lr) for lr in qs])

    def post(self, request):
        from datetime import date
        from apps.staff.models import LeaveType, LeaveRequest

        data = request.data
        leave_type_id = data.get('leave_type')
        from_date = (data.get('from_date') or '').strip()
        to_date = (data.get('to_date') or '').strip()
        reason = (data.get('reason') or '').strip()

        if not (leave_type_id and from_date and to_date and reason):
            return Response({'detail': 'leave_type, from_date, to_date and reason are required.'},
                            status=status.HTTP_400_BAD_REQUEST)

        leave_type = LeaveType.objects.filter(id=leave_type_id).first()
        if leave_type is None:
            return Response({'leave_type': 'Invalid leave type.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            d_from = date.fromisoformat(from_date)
            d_to = date.fromisoformat(to_date)
        except ValueError:
            return Response({'detail': 'Dates must be in YYYY-MM-DD format.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if d_to < d_from:
            return Response({'to_date': 'To date cannot be before from date.'},
                            status=status.HTTP_400_BAD_REQUEST)

        lr = LeaveRequest.objects.create(
            staff_id=request.user.staff_id, leave_type=leave_type,
            from_date=d_from, to_date=d_to, reason=reason, status='pending',
        )
        return Response({'detail': 'Leave request submitted.', 'leave': self._serialize(lr)},
                        status=status.HTTP_201_CREATED)


class TeacherTimetableView(APIView):
    """The logged-in teacher's own timetable for the active session, grouped by
    day and ordered by period. Tenant context is set by TenantMiddleware."""
    permission_classes = [IsTeacher]

    DAY_LABELS = [
        ('MON', 'Monday'), ('TUE', 'Tuesday'), ('WED', 'Wednesday'),
        ('THU', 'Thursday'), ('FRI', 'Friday'), ('SAT', 'Saturday'),
    ]

    def get(self, request):
        from apps.timetable.models import Timetable
        from apps.staff.models import Staff
        from .serializers import resolve_session

        staff = Staff.objects.filter(id=request.user.staff_id).first()
        session = resolve_session()
        session_year = session.session_year if session else None

        qs = (Timetable.objects
              .select_related('period', 'class_ref', 'subject')
              .prefetch_related('sections')
              .filter(teacher_id=request.user.staff_id))
        if session_year:
            qs = qs.filter(session_year=session_year)
        qs = qs.order_by('day', 'period__period_order')

        by_day = {code: [] for code, _ in self.DAY_LABELS}
        for tt in qs:
            if tt.day not in by_day:
                by_day[tt.day] = []
            sections = ', '.join(s.section_name for s in tt.sections.all()) if tt.sections.exists() else 'All'
            by_day[tt.day].append({
                'id': tt.id,
                'period': tt.period.name if tt.period_id else '',
                'period_order': tt.period.period_order if tt.period_id else 0,
                'start_time': tt.period.start_time.strftime('%H:%M') if tt.period_id else '',
                'end_time': tt.period.end_time.strftime('%H:%M') if tt.period_id else '',
                'is_break': tt.period.is_break if tt.period_id else False,
                'class_name': tt.class_ref.class_name if tt.class_ref_id else '',
                'sections': sections,
                'subject': tt.subject.name if tt.subject_id else '',
                'room': tt.room or '',
            })

        days = [{'code': code, 'label': label, 'periods': by_day.get(code, [])}
                for code, label in self.DAY_LABELS]

        return Response({
            'teacher': {
                'full_name': getattr(staff, 'full_name', request.user.full_name),
                'employee_id': getattr(staff, 'employee_id', request.user.employee_id),
            },
            'session_year': session_year,
            'days': days,
        })


class StudentTimetableView(APIView):
    """The logged-in student's own timetable for the active session, grouped
    by day and ordered by period — same Timetable rows the Admin Panel's Add/
    Update Timetable manages, so any admin edit is reflected here immediately
    (no separate copy, read live off the same table). Tenant context is set
    by TenantMiddleware."""
    permission_classes = [IsStudent]

    DAY_LABELS = TeacherTimetableView.DAY_LABELS

    def get(self, request):
        from apps.timetable.models import Timetable
        from apps.students.models import Student, ClassSectionMaster
        from apps.students.utils import get_class_master_for_student, get_section_master_for_student
        from .serializers import resolve_session

        student = Student.objects.filter(id=request.user.student_id, status='active').first()
        if student is None:
            return Response({'detail': 'Student record not found.'}, status=status.HTTP_404_NOT_FOUND)

        class_master = get_class_master_for_student(student)
        section_master = get_section_master_for_student(student)
        class_section = (
            ClassSectionMaster.objects.filter(class_master=class_master, section_master=section_master).first()
            if (class_master and section_master) else None
        )

        session = resolve_session()
        session_year = session.session_year if session else None

        by_day = {code: [] for code, _ in self.DAY_LABELS}
        if class_master and class_section:
            qs = (
                Timetable.objects
                .select_related('period', 'class_ref', 'subject', 'teacher')
                .filter(class_ref_id=class_master.id, sections__id=class_section.id)
            )
            if session_year:
                qs = qs.filter(session_year=session_year)
            qs = qs.order_by('day', 'period__period_order').distinct()

            for tt in qs:
                if tt.day not in by_day:
                    by_day[tt.day] = []
                by_day[tt.day].append({
                    'id': tt.id,
                    'period': tt.period.name if tt.period_id else '',
                    'period_order': tt.period.period_order if tt.period_id else 0,
                    'start_time': tt.period.start_time.strftime('%H:%M') if tt.period_id else '',
                    'end_time': tt.period.end_time.strftime('%H:%M') if tt.period_id else '',
                    'is_break': tt.period.is_break if tt.period_id else False,
                    'subject': tt.subject.name if tt.subject_id else '',
                    'teacher_name': tt.teacher.full_name if tt.teacher_id else '',
                    'room': tt.room or '',
                })

        days = [{'code': code, 'label': label, 'periods': by_day.get(code, [])}
                for code, label in self.DAY_LABELS]

        return Response({
            'class_name': class_master.class_name if class_master else None,
            'section_name': section_master.section if section_master else None,
            'session_year': session_year,
            'days': days,
        })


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
    """Generic user CRUD (used by school admin to manage staff/teacher accounts in their school)."""
    permission_classes = [IsSchoolAdmin]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CreateUserSerializer
        return UserSerializer

    def get_queryset(self):
        if self.request.user.role == 'super_admin':
            return User.objects.all().order_by('-created_at')
        qs = User.objects.filter(school_id=self.request.user.school_id).order_by('-created_at')
        # ?panel=admin|fees — used by the User Menu Access page so an
        # Access-Control holder only ever sees users who actually have that
        # panel (an Admin Panel holder shouldn't see Fees-only users, and
        # vice versa). Caller's tenant context is already their own school
        # (set by TenantMiddleware from their JWT), so this is safe here —
        # unlike the super_admin branch above, which spans many schools.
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
        # RBAC: only Super Admin may create users. School admins manage menu
        # overrides for existing users instead (see UserMenuOverrideView).
        if self.request.user.role != 'super_admin':
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Only a Super Admin can create users.')
        serializer.save()


class UserDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        if self.request.user.role == 'super_admin':
            return User.objects.all()
        return User.objects.filter(school_id=self.request.user.school_id)


# ---------- Super Admin: RBAC user creation ----------

class SuperAdminCreateUserView(generics.CreateAPIView):
    """Super Admin creates a user for any school with panel access + role(s)."""
    permission_classes = [IsSuperAdmin]
    serializer_class = SuperAdminCreateUserSerializer


class UserToggleActiveView(APIView):
    """Super Admin activates/deactivates any user."""
    permission_classes = [IsSuperAdmin]

    def post(self, request, pk):
        user = User.objects.filter(pk=pk).first()
        if user is None:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
        user.is_active = not user.is_active
        user.save(update_fields=['is_active'])
        return Response({'id': user.id, 'is_active': user.is_active})


class SuperAdminUserListView(APIView):
    """Super Admin: all users enriched with their panel access (admin/fees) and
    Access Control permission — read across each school's tenant DB."""
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        from collections import defaultdict
        from apps.rbac_tenant.models import UserRole
        from utils.tenant import register_school_database, set_current_tenant, clear_current_tenant

        users = list(User.objects.all().order_by('-created_at'))
        by_school = defaultdict(list)
        for u in users:
            if u.school_id:
                by_school[u.school_id].append(u.id)

        panels_map, admin_manage_map, fees_manage_map = defaultdict(list), {}, {}
        for school_id, uids in by_school.items():
            try:
                set_current_tenant(register_school_database(school_id))
                for ur in UserRole.objects.filter(user_id__in=uids):
                    panels_map[ur.user_id].append(ur.panel)
                    if ur.can_manage_access:
                        if ur.panel == 'admin':
                            admin_manage_map[ur.user_id] = True
                        elif ur.panel == 'fees':
                            fees_manage_map[ur.user_id] = True
            except Exception:
                pass
            finally:
                clear_current_tenant()

        return Response([{
            'id': u.id, 'full_name': u.full_name, 'username': u.username, 'email': u.email,
            'role': u.role, 'school_id': u.school_id, 'is_active': u.is_active,
            'panels': sorted(panels_map.get(u.id, [])),
            'admin_can_manage_access': admin_manage_map.get(u.id, False),
            'fees_can_manage_access': fees_manage_map.get(u.id, False),
        } for u in users])


class SuperAdminUserManageView(APIView):
    """Super Admin: fetch (GET) and edit (PATCH) a user — central profile fields
    plus panel access + Access Control permission (tenant UserRole rows)."""
    permission_classes = [IsSuperAdmin]

    def _enter(self, school_id):
        from utils.tenant import register_school_database, set_current_tenant
        set_current_tenant(register_school_database(school_id))

    def get(self, request, pk):
        from apps.rbac_tenant.models import UserRole
        user = User.objects.filter(pk=pk).first()
        if user is None:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
        panels, admin_can_manage, fees_can_manage = [], False, False
        if user.school_id:
            self._enter(user.school_id)
            for ur in UserRole.objects.filter(user_id=user.id):
                panels.append(ur.panel)
                if ur.can_manage_access:
                    if ur.panel == 'admin':
                        admin_can_manage = True
                    elif ur.panel == 'fees':
                        fees_can_manage = True
        return Response({
            'id': user.id, 'first_name': user.first_name, 'last_name': user.last_name,
            'username': user.username, 'email': user.email, 'school_id': user.school_id,
            'is_active': user.is_active, 'panels': panels,
            'admin_can_manage_access': admin_can_manage, 'fees_can_manage_access': fees_can_manage,
        })

    def patch(self, request, pk):
        from apps.rbac_tenant.models import UserRole
        user = User.objects.filter(pk=pk).first()
        if user is None:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
        if user.role == 'super_admin':
            return Response({'detail': 'Cannot edit the super admin here.'}, status=status.HTTP_400_BAD_REQUEST)

        data = request.data
        # --- central profile fields ---
        username = (data.get('username') or '').strip()
        if username and username != user.username:
            if User.objects.filter(username=username).exclude(pk=user.pk).exists():
                return Response({'username': 'Username already in use.'}, status=status.HTTP_400_BAD_REQUEST)
            user.username = username
        email = (data.get('email') or '').strip()
        if email and email.lower() != (user.email or '').lower():
            if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
                return Response({'email': 'Email already in use.'}, status=status.HTTP_400_BAD_REQUEST)
            user.email = email
        if 'first_name' in data:
            user.first_name = data.get('first_name') or user.first_name
        if 'last_name' in data:
            user.last_name = data.get('last_name') or ''
        password = data.get('password')
        if password:
            if len(password) < 8:
                return Response({'password': 'Min 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(password)
        user.save()

        # --- panel access + Access Control permission (tenant) ---
        panels = data.get('panels')
        can_manage_by_panel = {
            'admin': bool(data.get('admin_can_manage_access')),
            'fees': bool(data.get('fees_can_manage_access')),
        }
        if user.school_id and panels is not None:
            desired = set(panels)
            if not desired:
                return Response({'panels': 'At least one panel is required.'}, status=status.HTTP_400_BAD_REQUEST)
            self._enter(user.school_id)
            existing = {ur.panel: ur for ur in UserRole.objects.filter(user_id=user.id)}
            for p in set(existing) - desired:           # removed panels
                existing[p].delete()
            for p in desired:                            # added / updated panels
                ur = existing.get(p)
                if ur is None:
                    UserRole.objects.create(user_id=user.id, panel=p, can_manage_access=can_manage_by_panel[p])
                elif ur.can_manage_access != can_manage_by_panel[p]:
                    ur.can_manage_access = can_manage_by_panel[p]
                    ur.save(update_fields=['can_manage_access'])
        elif user.school_id and ('admin_can_manage_access' in data or 'fees_can_manage_access' in data):
            self._enter(user.school_id)
            if 'admin_can_manage_access' in data:
                UserRole.objects.filter(user_id=user.id, panel='admin').update(can_manage_access=can_manage_by_panel['admin'])
            if 'fees_can_manage_access' in data:
                UserRole.objects.filter(user_id=user.id, panel='fees').update(can_manage_access=can_manage_by_panel['fees'])

        return Response({'detail': 'User updated.'})


# ---------- Super Admin: School-Admin management ----------

class SchoolAdminListCreateView(generics.ListCreateAPIView):
    """Super Admin only: list all school admins or create a new school admin for an existing school."""
    permission_classes = [IsSuperAdmin]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CreateSchoolAdminSerializer
        return UserSerializer

    def get_queryset(self):
        qs = User.objects.filter(role='school_admin').order_by('-created_at')
        school_id = self.request.query_params.get('school_id')
        if school_id:
            qs = qs.filter(school_id=school_id)
        return qs


class SchoolAdminDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsSuperAdmin]
    queryset = User.objects.filter(role='school_admin')


class ResetSchoolAdminPasswordView(APIView):
    """Super Admin resets a school admin's password directly (no old password needed)."""
    permission_classes = [IsSuperAdmin]

    def post(self, request, pk):
        new_password = request.data.get('new_password', '')
        if len(new_password) < 8:
            return Response({'detail': 'Password must be at least 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(pk=pk, role='school_admin')
        except User.DoesNotExist:
            return Response({'detail': 'School admin not found.'}, status=status.HTTP_404_NOT_FOUND)
        user.set_password(new_password)
        user.save()
        return Response({'detail': 'Password updated successfully.'})


class SessionListView(APIView):
    """List all active sessions for the caller's school. A Super Admin has
    no associated school/tenant — SessionMaster only exists in per-school
    tenant DBs, and no tenant context is ever set for a Super Admin token
    (TenantMiddleware only switches DBs based on a JWT's school_id), so
    querying it would hit the central DB and 500 with "relation
    session_master does not exist". Session-year selection is a
    school-scoped concept that just doesn't apply to them."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not getattr(request.user, 'school_id', None):
            return Response([])
        from apps.students.models import SessionMaster
        sessions = SessionMaster.objects.filter(status=True).order_by('-session_year')

        data = [{
            'id': s.id,
            'session_year': s.session_year,
        } for s in sessions]

        return Response(data)


class ChangeSessionView(APIView):
    """Allow user to change their current working session"""
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        session_id = request.data.get('session_id')
        
        if not session_id:
            return Response(
                {'detail': 'session_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        from .serializers import resolve_session, build_session_tokens
        session = resolve_session(session_id)
        if session is None or str(session.id) != str(session_id):
            return Response(
                {'detail': 'Session not found or inactive'},
                status=status.HTTP_404_NOT_FOUND
            )

        tokens = build_session_tokens(request.user, session)
        return Response({
            'access': tokens['access'],
            'refresh': tokens['refresh'],
            'current_session': {
                'id': session.id,
                'session_year': session.session_year,
            }
        })


class GetSchoolCodeView(APIView):
    """Get school code from username/email (for fetching sessions on login page)"""
    permission_classes = [AllowAny]
    
    def post(self, request):
        identifier = request.data.get('email') or request.data.get('username')
        
        if not identifier:
            return Response(
                {'detail': 'email or username is required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Try to find user by email or username
            from django.db.models import Q
            user = User.objects.filter(
                Q(email=identifier) | Q(username=identifier)
            ).first()
            
            if not user or not user.school_id:
                return Response(
                    {'detail': 'User not found or no school assigned'},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Get school code from school
            from apps.schools.models import School
            school = School.objects.get(pk=user.school_id)
            
            return Response({
                'school_code': school.code,
                'school_name': school.name,
            })
            
        except Exception as e:
            return Response(
                {'detail': f'Error: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
