"""Tenant-scoped RBAC config endpoints.

- SchoolActiveMenuView (Super Admin): which central menus are active for a given
  school. Super Admin isn't tenant-scoped by JWT, so the view explicitly sets
  the target school's tenant context before touching SchoolActiveMenu.
- UserMenuOverrideView (School Admin): per-user menu on/off within the admin's
  OWN school. Runs in the caller's tenant context (set by TenantMiddleware from
  their JWT); the target user is verified to belong to that same school.
"""
from rest_framework.views import APIView
from rest_framework.response import Response

from rest_framework.permissions import IsAuthenticated

from utils.permissions import IsSuperAdmin
from utils.tenant import register_school_database, set_current_tenant, get_current_tenant
from apps.accounts.models import User
from apps.rbac.models import Menu
from .models import UserRole, SchoolActiveMenu, UserMenuOverride
from .services import visible_menu_ids, can_manage_access


class SchoolActiveMenuView(APIView):
    """GET/PUT a school's active-menu allowlist (the hard ceiling)."""
    permission_classes = [IsSuperAdmin]

    def _enter_school(self, school_id):
        alias = register_school_database(school_id)
        set_current_tenant(alias)
        return alias

    def get(self, request):
        school_id = request.query_params.get('school_id')
        panel = request.query_params.get('panel')
        if not school_id:
            return Response({'detail': 'school_id is required.'}, status=400)

        menus_qs = Menu.objects.filter(is_active=True)
        if panel in ('admin', 'fees'):
            menus_qs = menus_qs.filter(panel=panel)
        menus = list(menus_qs)

        self._enter_school(school_id)
        active_ids = list(SchoolActiveMenu.objects.values_list('menu_id', flat=True))

        return Response({
            'school_id': int(school_id),
            'active_menu_ids': active_ids,
            'menus': [
                {'id': m.id, 'code': m.code, 'label': m.label, 'panel': m.panel,
                 'parent_id': m.parent_id, 'url_path': m.url_path, 'display_order': m.display_order}
                for m in menus
            ],
        })

    def put(self, request):
        school_id = request.data.get('school_id')
        active_menu_ids = request.data.get('active_menu_ids')
        if not school_id or active_menu_ids is None:
            return Response({'detail': 'school_id and active_menu_ids are required.'}, status=400)
        desired = {int(x) for x in active_menu_ids}

        self._enter_school(school_id)
        existing = set(SchoolActiveMenu.objects.values_list('menu_id', flat=True))
        to_add = desired - existing
        to_remove = existing - desired
        if to_remove:
            SchoolActiveMenu.objects.filter(menu_id__in=to_remove).delete()
        SchoolActiveMenu.objects.bulk_create([SchoolActiveMenu(menu_id=mid) for mid in to_add])

        return Response({'school_id': int(school_id), 'active_menu_ids': sorted(desired)})


class UserMenuOverrideView(APIView):
    """GET/PUT per-user menu overrides. Allowed for a Super Admin, or for any
    user who has the 'Access Control' permission (can_manage_access) within the
    SAME school as the target user. Default menu visibility is all school-active
    menus; an override hides (is_granted=False) or re-shows (True) a menu."""
    permission_classes = [IsAuthenticated]

    def _authorize(self, request, user_id):
        """Returns (target_user, error_response). Enters the target's tenant DB."""
        target = User.objects.filter(id=user_id).first()
        if target is None:
            return None, Response({'detail': 'User not found.'}, status=404)

        is_super = request.user.role == 'super_admin'
        if not is_super:
            if target.school_id != request.user.school_id:
                return None, Response({'detail': 'User is not in your school.'}, status=403)
            # Caller's tenant context is already their school (set by middleware);
            # verify the caller holds the Access Control permission.
            if not can_manage_access(request.user.id, 'admin'):
                return None, Response({'detail': 'You do not have the Access Control permission.'}, status=403)

        # Ensure we're operating in the target user's school DB.
        if target.school_id:
            set_current_tenant(register_school_database(target.school_id))
        return target, None

    def get(self, request, user_id):
        target, err = self._authorize(request, user_id)
        if err:
            return err
        panel = request.query_params.get('panel', 'admin')

        active_ids = set(SchoolActiveMenu.objects.values_list('menu_id', flat=True))
        overrides = {o.menu_id: o.is_granted for o in UserMenuOverride.objects.filter(user_id=user_id)}
        effective = visible_menu_ids(user_id, panel)

        menus = Menu.objects.filter(panel=panel, is_active=True, id__in=active_ids)
        rows = [{
            'menu_id': m.id, 'code': m.code, 'label': m.label, 'parent_id': m.parent_id,
            'default_visible': True,                  # default = all school-active menus
            'override': overrides.get(m.id),          # None | True | False
            'effective': m.id in effective,
        } for m in menus]

        return Response({'user_id': int(user_id), 'panel': panel, 'menus': rows})

    def put(self, request, user_id):
        target, err = self._authorize(request, user_id)
        if err:
            return err
        menu_id = request.data.get('menu_id')
        is_granted = request.data.get('is_granted')  # True | False | None (clear)
        if not menu_id:
            return Response({'detail': 'menu_id is required.'}, status=400)

        if get_current_tenant() == 'default' and target.school_id:
            set_current_tenant(register_school_database(target.school_id))

        if is_granted is None:
            UserMenuOverride.objects.filter(user_id=user_id, menu_id=menu_id).delete()
        else:
            UserMenuOverride.objects.update_or_create(
                user_id=user_id, menu_id=menu_id,
                defaults={'is_granted': bool(is_granted), 'set_by': request.user.id},
            )
        return Response({'user_id': int(user_id), 'menu_id': int(menu_id), 'override': is_granted})
