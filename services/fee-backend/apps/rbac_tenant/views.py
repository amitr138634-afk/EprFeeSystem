"""Tenant-scoped RBAC config endpoints — Fees Panel side.

Mirrors admin-backend's apps/rbac_tenant/views.py exactly (same shared
tenant-DB tables: UserRole, SchoolActiveMenu, UserMenuOverride — both
services point at the same physical per-school tenant Postgres DB, so this
is a second view layer over the same data, not a copy). Added so a Fees
Panel user holding the 'Access Control' permission has somewhere to manage
Fees Panel users' menu visibility from — previously only admin-backend
exposed these endpoints, so a Fees-only Access Control holder (who may not
even have Admin Panel access) had no way to use this feature at all.

- SchoolActiveMenuView (Super Admin): which central menus are active for a
  given school. Super Admin isn't tenant-scoped by JWT, so the view
  explicitly sets the target school's tenant context before touching
  SchoolActiveMenu.
- UserMenuOverrideView (Fees Panel Access Control holder, or Super Admin):
  per-user menu on/off within the caller's OWN school, scoped to ONE panel
  per call — see its docstring for the full authorization contract.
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


class PanelUserListView(APIView):
    """Candidate-user picker for the Fees Panel's User Menu Access page,
    scoped to ONE panel (mirrors admin-backend's identical view — same
    shared tenant tables). Gated on can_manage_access for the requested
    panel, not IsSchoolAdmin — a Fees Panel Access Control holder typically
    has legacy role 'staff' (no Admin Panel role at all), so an
    IsSchoolAdmin-gated endpoint would reject them outright."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        panel = request.query_params.get('panel', 'fees')
        if panel not in ('admin', 'fees'):
            return Response({'detail': 'panel must be "admin" or "fees".'}, status=400)

        is_super = request.user.role == 'super_admin'
        if not is_super and not can_manage_access(request.user.id, panel):
            return Response({'detail': 'You do not have the Access Control permission.'}, status=403)

        school_id = request.user.school_id
        if not school_id:
            return Response([])

        candidates = User.objects.filter(school_id=school_id).exclude(role='super_admin').exclude(id=request.user.id)
        candidate_ids = list(candidates.values_list('id', flat=True))
        set_current_tenant(register_school_database(school_id))
        allowed_ids = set(UserRole.objects.filter(user_id__in=candidate_ids, panel=panel).values_list('user_id', flat=True))

        return Response([
            {'id': u.id, 'full_name': u.full_name, 'username': u.username}
            for u in candidates.filter(id__in=allowed_ids).order_by('first_name', 'last_name')
        ])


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
    """GET/PUT per-user menu overrides, scoped to ONE panel per call. Allowed
    for a Super Admin (any panel, any user), or for any caller who holds the
    'Access Control' permission (can_manage_access) for THAT SPECIFIC PANEL,
    within the SAME school as the target user — a Fees Panel Access Control
    holder may only manage Fees Panel users/menus, never Admin Panel ones.
    Default menu visibility is all school-active menus; an override hides
    (is_granted=False) or re-shows (True) a menu."""
    permission_classes = [IsAuthenticated]

    def _authorize(self, request, user_id, panel):
        """Returns (target_user, error_response). Enters the target's tenant DB."""
        target = User.objects.filter(id=user_id).first()
        if target is None:
            return None, Response({'detail': 'User not found.'}, status=404)

        is_super = request.user.role == 'super_admin'
        if not is_super:
            if target.school_id != request.user.school_id:
                return None, Response({'detail': 'User is not in your school.'}, status=403)
            # Caller's tenant context is already their school (set by middleware);
            # verify the caller holds the Access Control permission FOR THIS PANEL.
            if not can_manage_access(request.user.id, panel):
                return None, Response({'detail': 'You do not have the Access Control permission.'}, status=403)

        # Ensure we're operating in the target user's school DB.
        if target.school_id:
            set_current_tenant(register_school_database(target.school_id))

        # The target must actually have this panel — otherwise there's
        # nothing to manage here (and a non-super caller shouldn't be able
        # to probe/edit a same-school user who isn't even in their panel).
        if not UserRole.objects.filter(user_id=target.id, panel=panel).exists():
            return None, Response({'detail': 'User not found.'}, status=404)

        return target, None

    def get(self, request, user_id):
        panel = request.query_params.get('panel', 'fees')
        if panel not in ('admin', 'fees'):
            return Response({'detail': 'panel must be "admin" or "fees".'}, status=400)
        target, err = self._authorize(request, user_id, panel)
        if err:
            return err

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
        panel = request.data.get('panel', 'fees')
        if panel not in ('admin', 'fees'):
            return Response({'detail': 'panel must be "admin" or "fees".'}, status=400)
        target, err = self._authorize(request, user_id, panel)
        if err:
            return err
        menu_id = request.data.get('menu_id')
        is_granted = request.data.get('is_granted')  # True | False | None (clear)
        if not menu_id:
            return Response({'detail': 'menu_id is required.'}, status=400)

        if get_current_tenant() == 'default' and target.school_id:
            set_current_tenant(register_school_database(target.school_id))

        # Belt-and-braces: the menu being overridden must actually belong to
        # the authorized panel — without this, an Admin Panel Access
        # Control holder could pass panel='admin' to clear _authorize() on
        # this fee-backend endpoint, then submit a Fees Panel menu_id.
        if not Menu.objects.filter(id=menu_id, panel=panel).exists():
            return Response({'detail': 'That menu does not belong to this panel.'}, status=400)

        if is_granted is None:
            UserMenuOverride.objects.filter(user_id=user_id, menu_id=menu_id).delete()
        else:
            UserMenuOverride.objects.update_or_create(
                user_id=user_id, menu_id=menu_id,
                defaults={'is_granted': bool(is_granted), 'set_by': request.user.id},
            )
        return Response({'user_id': int(user_id), 'menu_id': int(menu_id), 'override': is_granted})
