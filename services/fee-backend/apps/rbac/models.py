"""Central RBAC tables — the master list of menus, the roles, and which menus
each role grants. These live in the CENTRAL DB (app label is in CENTRAL_APPS),
so they are shared by both the Admin-Panel and Fees-Panel backends pointing at
the same physical tables — exactly like apps.accounts / apps.schools.

Per-school and per-user RBAC data (which menus a school turned on, which role a
user has, per-user overrides) lives in apps.rbac_tenant instead, in each
school's own tenant DB.
"""
from django.db import models

PANEL_CHOICES = [('admin', 'Admin Panel'), ('fees', 'Fees Panel')]


class Menu(models.Model):
    """One navigable menu item (a nav destination or a grouping node). The
    master list across all schools; a school only sees a menu if it's in that
    school's SchoolActiveMenu list (apps.rbac_tenant)."""
    code = models.CharField(max_length=100)  # stable slug, e.g. 'students.list' (unique per panel)
    label = models.CharField(max_length=100)
    panel = models.CharField(max_length=10, choices=PANEL_CHOICES)
    parent = models.ForeignKey(
        'self', on_delete=models.CASCADE, null=True, blank=True, related_name='children',
    )
    icon = models.CharField(max_length=50, blank=True)
    url_path = models.CharField(max_length=200, blank=True)  # frontend route, e.g. '/students'
    display_order = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'rbac_menu'
        ordering = ['panel', 'display_order', 'id']
        unique_together = [('panel', 'code')]

    def __str__(self):
        return f'{self.panel}:{self.code}'


class Role(models.Model):
    """A role belongs to exactly one panel. A user with 'Both' panel access
    gets one Admin-Panel role + one Fees-Panel role (two UserRole rows)."""
    name = models.CharField(max_length=100)
    panel = models.CharField(max_length=10, choices=PANEL_CHOICES)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'rbac_role'
        unique_together = [('name', 'panel')]
        ordering = ['panel', 'name']

    def __str__(self):
        return f'{self.panel}:{self.name}'


class RoleMenuPermission(models.Model):
    """Grant: this role can access this menu. Row existence = granted; there is
    no separate boolean. Toggling a grid cell creates/deletes one of these."""
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name='menu_permissions')
    menu = models.ForeignKey(Menu, on_delete=models.CASCADE, related_name='role_permissions')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'rbac_role_menu_permission'
        unique_together = [('role', 'menu')]

    def __str__(self):
        return f'role={self.role_id} menu={self.menu_id}'
