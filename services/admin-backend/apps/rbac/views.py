"""Super-Admin RBAC configuration API (central DB). All endpoints are
IsSuperAdmin — these manage the global menu master list, roles, and the
role→menu permission grid for BOTH panels (filtered by ?panel=)."""
from django.db import transaction
from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.response import Response

from utils.permissions import IsSuperAdmin
from .models import Menu, Role, RoleMenuPermission
from .serializers import MenuSerializer, MenuTreeSerializer, RoleSerializer


def _build_menu_tree(panel):
    """All active menus for a panel as a nested tree (no permission filtering —
    this is the master list used by the grid and the school active-menu picker)."""
    menus = list(Menu.objects.filter(panel=panel, is_active=True))
    by_parent = {}
    for m in menus:
        by_parent.setdefault(m.parent_id, []).append(m)
    for m in menus:
        m._kids = by_parent.get(m.id, [])
    return by_parent.get(None, [])


class MenuListView(generics.ListAPIView):
    """Flat menu list, optional ?panel= filter."""
    serializer_class = MenuSerializer
    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        qs = Menu.objects.filter(is_active=True)
        panel = self.request.query_params.get('panel')
        if panel:
            qs = qs.filter(panel=panel)
        return qs


class MenuTreeView(APIView):
    """Nested menu tree for one panel (?panel=admin|fees, required)."""
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        panel = request.query_params.get('panel')
        if panel not in ('admin', 'fees'):
            return Response({'detail': 'panel=admin|fees is required.'}, status=400)
        roots = _build_menu_tree(panel)
        return Response(MenuTreeSerializer(roots, many=True).data)


class RoleListCreateView(generics.ListCreateAPIView):
    serializer_class = RoleSerializer
    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        qs = Role.objects.all()
        panel = self.request.query_params.get('panel')
        if panel:
            qs = qs.filter(panel=panel)
        return qs


class RoleDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = RoleSerializer
    permission_classes = [IsSuperAdmin]
    queryset = Role.objects.all()


class RoleMenuPermissionGridView(APIView):
    """The rows=menus × columns=roles grid for one panel.

    GET ?panel=  → {roles: [...], menus: [flat...], grants: [[role_id, menu_id], ...]}
    PUT ?panel=  → body {role_id, menu_id, granted: bool} toggles a single cell
                   (create/delete one RoleMenuPermission). Per-cell auto-save.
    """
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        panel = request.query_params.get('panel')
        if panel not in ('admin', 'fees'):
            return Response({'detail': 'panel=admin|fees is required.'}, status=400)
        roles = list(Role.objects.filter(panel=panel))
        menus = list(Menu.objects.filter(panel=panel, is_active=True))
        role_ids = [r.id for r in roles]
        grants = list(
            RoleMenuPermission.objects
            .filter(role_id__in=role_ids, menu__panel=panel)
            .values_list('role_id', 'menu_id')
        )
        return Response({
            'roles': RoleSerializer(roles, many=True).data,
            'menus': MenuSerializer(menus, many=True).data,
            'grants': [list(g) for g in grants],
        })

    def put(self, request):
        role_id = request.data.get('role_id')
        menu_id = request.data.get('menu_id')
        granted = bool(request.data.get('granted'))
        if not role_id or not menu_id:
            return Response({'detail': 'role_id and menu_id are required.'}, status=400)

        role = Role.objects.filter(id=role_id).first()
        menu = Menu.objects.filter(id=menu_id).first()
        if role is None or menu is None:
            return Response({'detail': 'Unknown role or menu.'}, status=404)
        if role.panel != menu.panel:
            return Response({'detail': 'Role and menu belong to different panels.'}, status=400)

        if granted:
            RoleMenuPermission.objects.get_or_create(role_id=role_id, menu_id=menu_id)
        else:
            RoleMenuPermission.objects.filter(role_id=role_id, menu_id=menu_id).delete()
        return Response({'role_id': role_id, 'menu_id': menu_id, 'granted': granted})
