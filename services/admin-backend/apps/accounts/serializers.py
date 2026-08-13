from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User


def session_db_alias(user):
    """Resolve the tenant DB alias for a user's school.

    Needed at LOGIN time: there is no JWT yet, so TenantMiddleware hasn't set the
    tenant context and SessionMaster queries would otherwise hit the central DB
    (which has no session_master table). Authenticated requests don't need this —
    the router already routes to the active tenant.
    """
    if not getattr(user, 'school_id', None):
        return None
    try:
        from utils.tenant import register_school_database
        return register_school_database(user.school_id)
    except Exception:
        return None


def active_sessions_qs(using=None):
    """All active sessions, latest year first (optionally from a specific DB)."""
    from apps.students.models import SessionMaster
    qs = SessionMaster.objects.filter(status=True).order_by('-session_year')
    return qs.using(using) if using else qs


def resolve_session(session_id=None, using=None):
    """Return the requested active SessionMaster, or the latest active one as default."""
    qs = active_sessions_qs(using)
    session = None
    if session_id:
        session = qs.filter(id=session_id).first()
    if session is None:
        session = qs.first()
    return session


def build_session_tokens(user, session):
    """Mint a fresh refresh/access pair carrying the standard + active-session claims."""
    refresh = CustomTokenObtainPairSerializer.get_token(user)
    if session is not None:
        refresh['session_id'] = session.id
        refresh['current_session'] = session.session_year
    return {'refresh': str(refresh), 'access': str(refresh.access_token)}


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    session_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)
    
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['email'] = user.email
        token['username'] = user.username or ''
        token['role'] = user.role
        token['full_name'] = user.full_name
        if user.school_id:
            token['school_id'] = user.school_id
            try:
                from apps.schools.models import School
                school = School.objects.get(pk=user.school_id)
                token['school_name'] = school.name
            except Exception:
                token['school_name'] = ''
        return token

    def validate(self, attrs):
        # Resolve the supplied identifier (username OR email) to a real account
        # so we can give a precise reason when sign-in fails.
        login_id = (attrs.get('email') or '').strip()
        password = attrs.get('password') or ''

        user_obj = None
        if login_id:
            if '@' in login_id:
                user_obj = User.objects.filter(email__iexact=login_id).first()
            else:
                user_obj = User.objects.filter(username=login_id).first()
            if user_obj:
                attrs['email'] = user_obj.email

        if user_obj is None:
            raise serializers.ValidationError(
                {'detail': 'No account found with this username or email.', 'code': 'user_not_found'}
            )
        if not user_obj.is_active:
            raise serializers.ValidationError(
                {'detail': 'This account is inactive. Please contact your administrator.', 'code': 'inactive'}
            )
        if not user_obj.check_password(password):
            raise serializers.ValidationError(
                {'detail': 'Incorrect password. Please try again.', 'code': 'wrong_password'}
            )

        # Get session_id from request
        session_id = attrs.pop('session_id', None)

        data = super().validate(attrs)
        if not self.user.is_active:
            raise serializers.ValidationError({'detail': 'Account is inactive.'})

        # Panel-access gate: both backends share the same credentials/JWT, so a
        # valid login is NOT enough — a non-super-admin must have a UserRole for
        # THIS service's panel, else they cannot sign into this panel at all.
        if self.user.role != 'super_admin':
            from django.conf import settings
            from utils.tenant import set_current_tenant
            from apps.rbac_tenant.models import UserRole
            alias = session_db_alias(self.user)
            if alias:
                set_current_tenant(alias)
            has_access = UserRole.objects.filter(
                user_id=self.user.id, panel=settings.RBAC_PANEL
            ).exists()
            if not has_access:
                panel_name = 'Fees Panel' if settings.RBAC_PANEL == 'fees' else 'Admin Panel'
                raise serializers.ValidationError(
                    {'detail': f'You do not have access to the {panel_name}.', 'code': 'no_panel_access'}
                )

        school_name = ''
        if self.user.school_id:
            try:
                from apps.schools.models import School
                school_name = School.objects.get(pk=self.user.school_id).name
            except Exception:
                pass
        
        data['user'] = {
            'id': self.user.id,
            'email': self.user.email,
            'username': self.user.username or '',
            'full_name': self.user.full_name,
            'role': self.user.role,
            'school_id': self.user.school_id,
            'school_name': school_name,
        }
        
        # Embed the selected (or default latest) active session into the tokens.
        # Route to the user's tenant DB explicitly — no tenant context exists yet
        # during login.
        try:
            alias = session_db_alias(self.user)
            session = resolve_session(session_id, using=alias)
            if session is not None:
                tokens = build_session_tokens(self.user, session)
                data['access'] = tokens['access']
                data['refresh'] = tokens['refresh']
                data['current_session'] = {'id': session.id, 'session_year': session.session_year}
            else:
                data['current_session'] = None

            data['available_sessions'] = [
                {'id': s.id, 'session_year': s.session_year} for s in active_sessions_qs(using=alias)
            ]
        except Exception:
            data['current_session'] = None
            data['available_sessions'] = []

        # Resolve this panel's effective menus for the nav. Own try/except so a
        # menu-resolution failure never affects session resolution or the login
        # itself; fail closed to an empty nav rather than crashing.
        data['menus'] = []
        data['can_manage_access'] = False
        # ALL panels this user has a UserRole for (not just settings.RBAC_PANEL)
        # — lets the frontend offer a direct "Switch Panel" link for a user who
        # holds both Admin Panel and Fees Panel access, without a second login.
        data['panels'] = []
        try:
            from django.conf import settings
            from utils.tenant import set_current_tenant
            from apps.rbac_tenant.services import compute_effective_menus, can_manage_access
            from apps.rbac_tenant.models import UserRole
            alias = session_db_alias(self.user)  # ensures the school DB is registered
            if alias:
                set_current_tenant(alias)  # tenant-routed RBAC models read this; middleware clears it at request end
                data['menus'] = compute_effective_menus(self.user.id, settings.RBAC_PANEL)
                data['can_manage_access'] = can_manage_access(self.user.id, settings.RBAC_PANEL)
                data['panels'] = list(UserRole.objects.filter(user_id=self.user.id).values_list('panel', flat=True))
        except Exception:
            data['menus'] = []
            data['can_manage_access'] = False
            data['panels'] = []

        return data


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = ['id', 'email', 'username', 'first_name', 'last_name', 'full_name',
                  'role', 'school_id', 'phone', 'is_active', 'created_at']
        read_only_fields = ['id', 'created_at']


class CreateUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ['email', 'first_name', 'last_name', 'role', 'school_id', 'phone', 'password']

    def validate_role(self, value):
        # Don't allow assigning super_admin via the generic endpoint
        if value == 'super_admin':
            raise serializers.ValidationError('Cannot assign super_admin role via this endpoint.')
        return value

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class CreateSchoolAdminSerializer(serializers.ModelSerializer):
    """Super Admin uses this to create a school_admin user attached to an existing school."""
    password = serializers.CharField(write_only=True, min_length=8)
    school_id = serializers.IntegerField(required=True)

    class Meta:
        model = User
        fields = ['email', 'username', 'first_name', 'last_name', 'phone', 'school_id', 'password']

    def validate_school_id(self, value):
        from apps.schools.models import School
        if not School.objects.filter(pk=value).exists():
            raise serializers.ValidationError('School does not exist.')
        return value

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('Email already in use.')
        return value

    def create(self, validated_data):
        password = validated_data.pop('password')
        validated_data['role'] = 'school_admin'
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)


class SuperAdminCreateUserSerializer(serializers.Serializer):
    """Super Admin creates a user for any school with explicit panel access and
    per-panel role(s). Writes the central User row + the tenant UserRole row(s).

    Panel access: 'admin', 'fees', or both. A 'Both' user gets one admin-panel
    role and one fees-panel role (two UserRole rows). Backend API enforcement
    still uses the legacy flat `role` for now (deferred per plan), so we set a
    sensible legacy role: 'school_admin' if the user has admin-panel access,
    else 'staff'.
    """
    school_id = serializers.IntegerField()
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    username = serializers.CharField(max_length=50)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=8)
    panels = serializers.ListField(child=serializers.ChoiceField(choices=['admin', 'fees']), allow_empty=False)
    # Roles are optional (default visibility is all school-active menus regardless).
    admin_role_id = serializers.IntegerField(required=False, allow_null=True)
    fees_role_id = serializers.IntegerField(required=False, allow_null=True)
    # 'Access Control' permission is per-panel: an admin-panel Access Control
    # holder may only manage admin-panel users/menus, a fees-panel holder only
    # fees-panel ones (see UserMenuOverrideView) — so each panel gets its own
    # flag, only meaningful when that panel is actually selected above.
    admin_can_manage_access = serializers.BooleanField(required=False, default=False)
    fees_can_manage_access = serializers.BooleanField(required=False, default=False)

    def validate_school_id(self, value):
        from apps.schools.models import School
        if not School.objects.filter(pk=value).exists():
            raise serializers.ValidationError('School does not exist.')
        return value

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError('Username already in use.')
        return value

    def validate(self, attrs):
        from apps.rbac.models import Role
        panels = set(attrs['panels'])

        # Roles are optional; if one is supplied it must match the panel.
        rid = attrs.get('admin_role_id')
        if rid and not Role.objects.filter(id=rid, panel='admin').exists():
            raise serializers.ValidationError({'admin_role_id': 'Not a valid admin-panel role.'})
        rid = attrs.get('fees_role_id')
        if rid and not Role.objects.filter(id=rid, panel='fees').exists():
            raise serializers.ValidationError({'fees_role_id': 'Not a valid fees-panel role.'})

        email = (attrs.get('email') or '').strip()
        if email and User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError({'email': 'Email already in use.'})
        return attrs

    def create(self, validated_data):
        import logging
        from django.db import transaction
        from utils.tenant import register_school_database, set_current_tenant, clear_current_tenant
        from apps.rbac_tenant.models import UserRole
        logger = logging.getLogger(__name__)

        panels = set(validated_data['panels'])
        school_id = validated_data['school_id']
        email = (validated_data.get('email') or '').strip() or f"{validated_data['username']}@school{school_id}.local"
        legacy_role = 'school_admin' if 'admin' in panels else 'staff'

        # 1. Central user row.
        with transaction.atomic(using='default'):
            user = User(
                email=email,
                username=validated_data['username'],
                first_name=validated_data['first_name'],
                last_name=validated_data.get('last_name', ''),
                role=legacy_role,
                school_id=school_id,
                is_active=True,
            )
            user.set_password(validated_data['password'])
            user.save(using='default')

        # 2. Tenant UserRole rows. No true cross-DB atomicity — on failure,
        #    compensate by deleting the central user we just created.
        try:
            set_current_tenant(register_school_database(school_id))
            if 'admin' in panels:
                UserRole.objects.create(
                    user_id=user.id, role_id=validated_data.get('admin_role_id'), panel='admin',
                    can_manage_access=bool(validated_data.get('admin_can_manage_access')),
                )
            if 'fees' in panels:
                UserRole.objects.create(
                    user_id=user.id, role_id=validated_data.get('fees_role_id'), panel='fees',
                    can_manage_access=bool(validated_data.get('fees_can_manage_access')),
                )
        except Exception as exc:
            clear_current_tenant()
            try:
                User.objects.using('default').filter(id=user.id).delete()
            except Exception:
                logger.error('RBAC: failed to roll back central user %s after tenant write error', user.id)
            raise serializers.ValidationError({'detail': f'Could not assign roles: {exc}. User was not created.'})
        finally:
            clear_current_tenant()

        self._created_user = user
        return user

    def to_representation(self, instance):
        return {
            'id': instance.id,
            'username': instance.username,
            'full_name': instance.full_name,
            'school_id': instance.school_id,
            'panels': self.validated_data.get('panels', []),
        }
