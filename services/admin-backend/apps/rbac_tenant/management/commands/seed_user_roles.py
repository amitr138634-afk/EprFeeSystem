"""One-time backfill: give every existing central User a tenant UserRole row,
derived from their legacy flat `role` field.

User data itself does NOT move (User stays central). This only seeds the new
per-panel RBAC link:
  - super_admin users are skipped (not school-scoped).
  - every other user gets a central Role(name=<old role>, panel='admin') (created
    once) and a tenant UserRole(user_id, role_id, panel='admin') in their school's DB.

Usage:
    python manage.py seed_user_roles --dry-run   # counts only, no writes
    python manage.py seed_user_roles             # apply
"""
from collections import defaultdict

from django.core.management.base import BaseCommand

from apps.accounts.models import User
from apps.rbac.models import Role
from apps.rbac_tenant.models import UserRole
from utils.tenant import register_school_database, set_current_tenant, clear_current_tenant


class Command(BaseCommand):
    help = 'Backfill tenant UserRole rows for existing users from their legacy flat role.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Print counts without writing.')

    def handle(self, *args, **options):
        dry = options['dry_run']

        users = User.objects.exclude(role='super_admin').filter(school_id__isnull=False)
        by_school = defaultdict(list)
        for u in users:
            by_school[u.school_id].append(u)

        # Pre-create the central Role rows (idempotent) for each distinct legacy role.
        role_ids = {}
        distinct_roles = sorted({u.role for u in users})
        for rname in distinct_roles:
            if dry:
                existing = Role.objects.filter(name=rname, panel='admin').first()
                role_ids[rname] = existing.id if existing else None
                self.stdout.write(f"  role '{rname}' (panel=admin): {'exists' if existing else 'WOULD CREATE'}")
            else:
                role, _ = Role.objects.get_or_create(name=rname, panel='admin')
                role_ids[rname] = role.id

        summary = {}
        for school_id, school_users in by_school.items():
            created = skipped = 0
            if not dry:
                set_current_tenant(register_school_database(school_id))
            for u in school_users:
                rid = role_ids.get(u.role)
                if dry:
                    # Can't reliably check tenant existence without entering it; report intent.
                    created += 1
                    continue
                _, was_created = UserRole.objects.get_or_create(
                    user_id=u.id, panel='admin', defaults={'role_id': rid},
                )
                created += int(was_created)
                skipped += int(not was_created)
            if not dry:
                clear_current_tenant()
            summary[school_id] = {'users': len(school_users), 'created': created, 'already': skipped}

        self.stdout.write(self.style.SUCCESS(f"[{'DRY-RUN' if dry else 'APPLIED'}] schools={len(by_school)} users={users.count()}"))
        for sid, s in sorted(summary.items()):
            self.stdout.write(f"  school {sid}: users={s['users']} created={s['created']} already={s.get('already', 0)}")
