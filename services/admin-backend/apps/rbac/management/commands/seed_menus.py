"""Seed the central Menu master list for the ADMIN PANEL.

Menus are not auto-discovered (no decorator/sync for now) — this command holds
the current Admin-Panel navigation, transcribed from admin-frontend's
SCHOOL_ADMIN_NAV (src/components/layout/TopNav.jsx), and upserts it into the
central `rbac_menu` table keyed on `code` (idempotent). Group/title nodes are
modelled as parent menus with no url_path; leaf nodes carry the route.

Menus previously seeded for this panel but no longer present are marked inactive
(scoped to panel='admin' only, so this never touches Fees-Panel menus).

Usage:
    python manage.py seed_menus            # apply
    python manage.py seed_menus --dry-run  # print the diff, write nothing
"""
from django.core.management.base import BaseCommand

from apps.rbac.models import Menu

PANEL = 'admin'

# Nested tree: each node = {code, label, [url_path], [children]}.
TREE = [
    {'code': 'students', 'label': 'Students', 'children': [
        {'code': 'students.list', 'label': 'Student List', 'url_path': '/students'},
        {'code': 'students.strength', 'label': 'Student Strength', 'url_path': '/students/strength'},
    ]},
    {'code': 'staff', 'label': 'Staff', 'children': [
        {'code': 'staff.list', 'label': 'Staff List', 'url_path': '/staff'},
        {'code': 'staff.departments', 'label': 'Department Master', 'url_path': '/staff/departments'},
        {'code': 'staff.designations', 'label': 'Designation Master', 'url_path': '/staff/designations'},
        {'code': 'staff.dept_designation', 'label': 'Department-Designation Master', 'url_path': '/staff/dept-designation-mapping'},
    ]},
    {'code': 'attendance', 'label': 'Attendance', 'children': [
        {'code': 'attendance.student', 'label': 'Student Attendance', 'children': [
            {'code': 'attendance.student.mark', 'label': 'Student Attendance', 'url_path': '/attendance/mark'},
            {'code': 'attendance.student.register', 'label': 'Attendance Register', 'url_path': '/attendance/date-wise'},
            {'code': 'attendance.student.absent_log', 'label': 'Absent Log', 'url_path': '/attendance/absent-log'},
            {'code': 'attendance.student.monthly', 'label': 'Class Wise Attendance Status', 'url_path': '/attendance/monthly'},
            {'code': 'attendance.student.summary', 'label': 'Date Wise Summary', 'url_path': '/attendance/summary'},
        ]},
        {'code': 'attendance.staff', 'label': 'Staff Attendance', 'children': [
            {'code': 'attendance.staff.shifts', 'label': 'Manage Shift', 'url_path': '/attendance/staff/shifts'},
            {'code': 'attendance.staff.shift_assignment', 'label': 'Shift Assignment', 'url_path': '/attendance/staff/shift-assignment'},
            {'code': 'attendance.staff.mark', 'label': 'Staff Attendance', 'url_path': '/attendance/staff/mark'},
            {'code': 'attendance.staff.monthly', 'label': 'Monthly Staff Attendance Report', 'url_path': '/attendance/staff/monthly'},
            {'code': 'attendance.staff.holidays', 'label': 'Staff Holiday List', 'url_path': '/attendance/staff/holidays'},
            {'code': 'attendance.staff.leave_requests', 'label': 'Staff Leave Request', 'url_path': '/attendance/staff/leave-requests'},
            {'code': 'attendance.staff.leave_balance', 'label': 'Leave Balance Report', 'url_path': '/attendance/staff/leave-balance'},
            {'code': 'attendance.staff.date_wise', 'label': 'Date Wise Staff Summary', 'url_path': '/attendance/staff/date-wise'},
        ]},
    ]},
    {'code': 'academics', 'label': 'Academics', 'children': [
        {'code': 'academics.datesheet', 'label': 'Date Sheet', 'url_path': '/academics/datesheet'},
        {'code': 'academics.study_material', 'label': 'Study Material', 'url_path': '/academics/study-material'},
        {'code': 'academics.event_calendar', 'label': 'Event Calendar', 'url_path': '/academics/event-calendar'},
        {'code': 'academics.notices', 'label': 'Notices', 'children': [
            {'code': 'academics.student_notice', 'label': 'Student Notice', 'url_path': '/academics/student-notice'},
            {'code': 'academics.staff_notice', 'label': 'Staff Notice', 'url_path': '/academics/staff-notice'},
        ]},
        {'code': 'academics.newsfeed', 'label': 'Newsfeed', 'children': [
            {'code': 'academics.newsfeed_create', 'label': 'Create Newsfeed', 'url_path': '/academics/newsfeed/create'},
            {'code': 'academics.newsfeed_list', 'label': 'Newsfeed', 'url_path': '/academics/newsfeed'},
        ]},
        {'code': 'academics.homework', 'label': 'Homework', 'children': [
            {'code': 'homework.create', 'label': 'Create Homework', 'url_path': '/academics/homework/create'},
            {'code': 'homework.view', 'label': 'View Homework', 'url_path': '/academics/homework/report'},
        ]},
    ]},
    {'code': 'masters', 'label': 'Masters', 'children': [
        {'code': 'masters.grade_scale', 'label': 'Grade Scale', 'url_path': '/academics/grade-scale'},
        {'code': 'masters.subjects', 'label': 'Subject Master', 'url_path': '/masters/subjects'},
        {'code': 'masters.periods', 'label': 'Period Master', 'url_path': '/masters/periods'},
        {'code': 'masters.grade', 'label': 'Grade Master', 'url_path': '/cce/grade-master'},
        {'code': 'masters.test', 'label': 'Test Master', 'url_path': '/cce/test-master'},
        {'code': 'masters.test_schedule', 'label': 'Test Schedule', 'url_path': '/cce/test-schedule'},
        {'code': 'masters.co_scholastic', 'label': 'Co-Scholastic Subject Master', 'url_path': '/cce/co-scholastic-subjects'},
    ]},
    {'code': 'timetable', 'label': 'Timetable', 'children': [
        {'code': 'timetable.add_update', 'label': 'Add / Update Timetable', 'url_path': '/timetable/add-update'},
        {'code': 'timetable.teacher', 'label': 'View Teacher Timetable', 'url_path': '/timetable/teacher'},
        {'code': 'timetable.day_wise', 'label': 'View Day Wise Timetable', 'url_path': '/timetable/day-wise'},
        {'code': 'timetable.class_wise', 'label': 'Class Wise Timetable', 'url_path': '/timetable/class-wise'},
        {'code': 'timetable.workload', 'label': 'Timetable Workload', 'url_path': '/timetable/workload'},
        {'code': 'timetable.substitute_report', 'label': 'Teacher Substitute Report', 'url_path': '/timetable/substitute-report'},
        {'code': 'timetable.monthly_substitute', 'label': 'Month Wise Substitute Report', 'url_path': '/timetable/monthly-substitute'},
    ]},
    {'code': 'cce', 'label': 'CCE', 'children': [
        {'code': 'cce.assign', 'label': 'Assign Subject & Test', 'children': [
            {'code': 'cce.assign.subjects', 'label': 'Assign Subject & Test', 'url_path': '/cce/assign-subjects'},
            {'code': 'cce.assign.marks_feeding', 'label': 'Marks Feeding', 'url_path': '/cce/enter-marks'},
            {'code': 'cce.assign.calculation', 'label': 'Calculation Master', 'url_path': '/academics/calculation'},
            {'code': 'cce.assign.remarks', 'label': 'Remark Master', 'url_path': '/cce/remarks'},
            {'code': 'cce.assign.signatures', 'label': 'Signature Master', 'url_path': '/cce/signatures'},
            {'code': 'cce.assign.report_card', 'label': 'Generate Report Card', 'url_path': '/report-card/generate'},
        ]},
        {'code': 'cce.allocation', 'label': 'Subject Allocation', 'children': [
            {'code': 'cce.allocation.assign', 'label': 'Assign Subject', 'url_path': '/cce/class-allocation'},
            {'code': 'cce.allocation.student', 'label': 'Add Subject (Student)', 'url_path': '/cce/student-subjects'},
            {'code': 'cce.allocation.multiple', 'label': 'Multiple Subject Mapping', 'url_path': '/cce/multiple-subject-mapping'},
        ]},
        {'code': 'cce.online', 'label': 'Online Classes', 'children': [
            {'code': 'cce.online.classes', 'label': 'Online Classes', 'url_path': '/cce/online-classes'},
        ]},
    ]},
    {'code': 'library', 'label': 'Library', 'children': [
        {'code': 'library.catalog', 'label': 'Catalog', 'children': [
            {'code': 'library.books', 'label': 'Books', 'url_path': '/library/books'},
            {'code': 'library.copies', 'label': 'Book Copies (Accession)', 'url_path': '/library/copies'},
        ]},
        {'code': 'library.members_grp', 'label': 'Members', 'children': [
            {'code': 'library.members', 'label': 'Library Members / Cards', 'url_path': '/library/members'},
        ]},
        {'code': 'library.circulation_grp', 'label': 'Circulation', 'children': [
            {'code': 'library.circulation', 'label': 'Issue / Return', 'url_path': '/library/circulation'},
            {'code': 'library.reservations', 'label': 'Reservations', 'url_path': '/library/reservations'},
        ]},
        {'code': 'library.fines_grp', 'label': 'Fines', 'children': [
            {'code': 'library.fines', 'label': 'Fines', 'url_path': '/library/fines'},
            {'code': 'library.policy', 'label': 'Library Policy', 'url_path': '/library/policy'},
        ]},
        {'code': 'library.digital_grp', 'label': 'Digital Library', 'children': [
            {'code': 'library.ebooks', 'label': 'E-Books', 'url_path': '/library/ebooks'},
        ]},
        {'code': 'library.masters', 'label': 'Masters', 'children': [
            {'code': 'library.masters.authors', 'label': 'Author Master', 'url_path': '/library/masters/authors'},
            {'code': 'library.masters.publishers', 'label': 'Publisher Master', 'url_path': '/library/masters/publishers'},
            {'code': 'library.masters.categories', 'label': 'Category Master', 'url_path': '/library/masters/categories'},
            {'code': 'library.masters.languages', 'label': 'Language Master', 'url_path': '/library/masters/languages'},
            {'code': 'library.masters.racks', 'label': 'Rack / Shelf Master', 'url_path': '/library/masters/racks'},
        ]},
        {'code': 'library.reports', 'label': 'Reports', 'children': [
            {'code': 'library.reports.issued', 'label': 'Issued Books', 'url_path': '/library/reports/issued'},
            {'code': 'library.reports.overdue', 'label': 'Overdue Books', 'url_path': '/library/reports/overdue'},
            {'code': 'library.reports.lost', 'label': 'Lost Books', 'url_path': '/library/reports/lost'},
            {'code': 'library.reports.popular', 'label': 'Popular Books', 'url_path': '/library/reports/popular'},
            {'code': 'library.reports.member_history', 'label': 'Member History', 'url_path': '/library/reports/member-history'},
        ]},
    ]},
]


class Command(BaseCommand):
    help = 'Seed the central Menu master list for the Admin Panel.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Print the diff without writing.')

    def handle(self, *args, **options):
        dry = options['dry_run']
        self.seen = set()
        self.created = 0
        self.updated = 0
        self.unchanged = 0

        self._walk(TREE, parent=None, dry=dry)

        # Staleness: deactivate panel menus no longer in the tree (panel-scoped).
        stale_qs = Menu.objects.filter(panel=PANEL, is_active=True).exclude(code__in=self.seen)
        stale = list(stale_qs.values_list('code', flat=True))
        if not dry:
            stale_qs.update(is_active=False)

        self.stdout.write(self.style.SUCCESS(
            f"[{'DRY-RUN' if dry else 'APPLIED'}] panel={PANEL}: "
            f"created={self.created} updated={self.updated} unchanged={self.unchanged} "
            f"deactivated={len(stale)}"
        ))
        if stale:
            self.stdout.write(f"  deactivated codes: {stale}")

    def _walk(self, nodes, parent, dry):
        for order, node in enumerate(nodes):
            code = node['code']
            self.seen.add(code)
            fields = {
                'label': node['label'],
                'panel': PANEL,
                'parent': parent,
                'url_path': node.get('url_path', ''),
                'icon': node.get('icon', ''),
                'display_order': order,
                'is_active': True,
            }
            obj = Menu.objects.filter(panel=PANEL, code=code).first()
            if obj is None:
                self.created += 1
                if dry:
                    self.stdout.write(f"  + CREATE {code} ({node['label']})")
                    obj = None
                else:
                    obj = Menu.objects.create(code=code, **fields)
            else:
                changed = any(getattr(obj, k) != v for k, v in fields.items() if k != 'parent') \
                    or obj.parent_id != (parent.id if parent else None)
                if changed:
                    self.updated += 1
                    if dry:
                        self.stdout.write(f"  ~ UPDATE {code}")
                    else:
                        for k, v in fields.items():
                            setattr(obj, k, v)
                        obj.save()
                else:
                    self.unchanged += 1

            # Recurse. In a real run obj is always set (correct parent linkage);
            # in dry-run a brand-new parent is None, so children just report
            # under the nearest existing ancestor — cosmetic only, nothing writes.
            self._walk(node.get('children', []), parent=(obj or parent), dry=dry)
