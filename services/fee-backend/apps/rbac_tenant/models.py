"""Per-school RBAC tables — which menus a school turned on, which role each
user has (per panel), and per-user menu overrides. These live in each school's
TENANT DB (app label is NOT in CENTRAL_APPS), so each school's role/override
data is isolated to its own database.

They reference the central apps.accounts.User / apps.rbac.Role / apps.rbac.Menu
rows by plain integer id (no cross-DB ForeignKey), the same convention already
used across this codebase for school_id, entered_by, etc.
"""
from django.db import models

PANEL_CHOICES = [('admin', 'Admin Panel'), ('fees', 'Fees Panel')]


class UserRole(models.Model):
    """A user's access to one panel within this school. Row presence = the user
    has that panel. unique_together (user_id, panel) → 'Both' = two rows.

    Default menu visibility is ALL of the school's active menus (not gated by a
    role); `role_id` is optional (roles are an optional grouping, not required).
    `can_manage_access` = this user may manage other users' menu access within
    the school (the 'Access Control' permission granted by the Super User)."""
    user_id = models.IntegerField()   # central apps.accounts.User.id
    role_id = models.IntegerField(null=True, blank=True)   # optional central apps.rbac.Role.id
    panel = models.CharField(max_length=10, choices=PANEL_CHOICES)
    can_manage_access = models.BooleanField(default=False)
    assigned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'rbac_user_role'
        unique_together = [('user_id', 'panel')]

    def __str__(self):
        return f'user={self.user_id} {self.panel} role={self.role_id}'


class SchoolActiveMenu(models.Model):
    """Presence of a row = this menu is active for this school. The hard ceiling:
    a menu can only ever appear for a user if it's active for the school."""
    menu_id = models.IntegerField(unique=True)   # central apps.rbac.Menu.id
    activated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'rbac_school_active_menu'

    def __str__(self):
        return f'active menu={self.menu_id}'


class UserMenuOverride(models.Model):
    """Per-user override of the role-derived default. is_granted=True force-shows
    a menu the role lacks; is_granted=False force-hides one the role has. Always
    bounded by SchoolActiveMenu (an override can't resurrect an inactive menu)."""
    user_id = models.IntegerField()   # central apps.accounts.User.id
    menu_id = models.IntegerField()   # central apps.rbac.Menu.id
    is_granted = models.BooleanField()
    set_by = models.IntegerField(null=True, blank=True)  # acting School Admin's user id
    set_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'rbac_user_menu_override'
        unique_together = [('user_id', 'menu_id')]

    def __str__(self):
        return f'user={self.user_id} menu={self.menu_id} granted={self.is_granted}'
