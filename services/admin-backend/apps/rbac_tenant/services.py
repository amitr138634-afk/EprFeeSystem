"""Effective-menu computation — the single source of truth for "which menus
does this user actually get, for this panel."

Model (per the approved architecture):
  - A user has a panel if a UserRole row exists for (user, panel).
  - DEFAULT: the user sees ALL of the school's active menus for that panel.
  - Per-user overrides adjust that default: is_granted=False hides a menu,
    is_granted=True re-shows one (bounded by the school's active set).
  - Hiding is HIERARCHICAL: hiding a parent menu hides its whole subtree (the
    nav is built top-down, so a hidden parent's children can't appear).

Reads span the central DB (Menu) and the current tenant DB (UserRole,
SchoolActiveMenu, UserMenuOverride). Must be called with the correct tenant
context set. Fails closed: any error yields an empty menu set.
"""
from collections import defaultdict

from apps.rbac.models import Menu
from apps.rbac_tenant.models import UserRole, SchoolActiveMenu, UserMenuOverride


def has_panel_access(user_id, panel):
    return UserRole.objects.filter(user_id=user_id, panel=panel).exists()


def can_manage_access(user_id, panel='admin'):
    """False on any failure (same fail-closed convention as
    compute_effective_menus below) — most importantly, a Super Admin has no
    associated school/tenant, so UserRole (a tenant table) doesn't even
    exist in whatever DB they're currently querying (the central DB, since
    no tenant context was ever set for them); querying it uncaught 500s
    EffectiveMenusView for every Super Admin login."""
    try:
        ur = UserRole.objects.filter(user_id=user_id, panel=panel).first()
        return bool(ur and ur.can_manage_access)
    except Exception:
        return False


def effective_menu_ids(user_id, panel):
    """The 'direct' effective set: default = all school-active menus of this
    panel, minus per-user denies, plus per-user grants (bounded by active).
    Hierarchy is NOT applied here — see visible_menu_ids for the pruned set."""
    if not has_panel_access(user_id, panel):
        return set()

    panel_menu_ids = set(Menu.objects.filter(panel=panel, is_active=True).values_list('id', flat=True))
    active_ids = set(SchoolActiveMenu.objects.values_list('menu_id', flat=True))
    panel_active = panel_menu_ids & active_ids  # default visible set

    overrides = list(UserMenuOverride.objects.filter(user_id=user_id))
    deny = {o.menu_id for o in overrides if not o.is_granted}
    grant = {o.menu_id for o in overrides if o.is_granted}

    return (panel_active - deny) | (grant & panel_active)


def _menus_by_parent(panel):
    menus = list(Menu.objects.filter(panel=panel, is_active=True).order_by('display_order', 'id'))
    by_parent = defaultdict(list)
    for m in menus:
        by_parent[m.parent_id].append(m)
    return by_parent


def visible_menu_ids(user_id, panel):
    """Final visible set after HIERARCHICAL pruning: a menu shows only if it is
    in the effective set AND its parent shows (a hidden parent hides its subtree)."""
    eff = effective_menu_ids(user_id, panel)
    by_parent = _menus_by_parent(panel)
    visible = set()

    def walk(parent_id):
        for m in by_parent.get(parent_id, []):
            if m.id in eff:
                visible.add(m.id)
                walk(m.id)

    walk(None)
    return visible


def compute_effective_menus(user_id, panel):
    """Ordered, nested menu tree for this user+panel, built top-down so a hidden
    parent removes its whole subtree. [] on any failure."""
    try:
        eff = effective_menu_ids(user_id, panel)
        by_parent = _menus_by_parent(panel)

        def build(parent_id):
            out = []
            for m in by_parent.get(parent_id, []):
                if m.id not in eff:
                    continue  # skip this menu AND its subtree
                out.append({
                    'code': m.code, 'label': m.label, 'url_path': m.url_path,
                    'icon': m.icon, 'children': build(m.id),
                })
            return out

        return build(None)
    except Exception:
        return []
