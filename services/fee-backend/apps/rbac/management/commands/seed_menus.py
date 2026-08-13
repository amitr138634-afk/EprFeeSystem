"""Seed the central Menu master list for the FEES PANEL.

Menus are not auto-discovered (no decorator/sync for now) — this command holds
the current Fees-Panel navigation, transcribed from fee-frontend's NAV
(src/components/layout/TopNav.jsx), and upserts it into the central `rbac_menu`
table keyed on `code` (idempotent). Group/title nodes are modelled as parent
menus with no url_path; leaf nodes carry the route.

Menus previously seeded for this panel but no longer present are marked inactive
(scoped to panel='fees' only, so this never touches Admin-Panel menus).

Usage:
    python manage.py seed_menus            # apply
    python manage.py seed_menus --dry-run  # print the diff, write nothing
"""
from django.core.management.base import BaseCommand

from apps.rbac.models import Menu

PANEL = 'fees'

# Nested tree: each node = {code, label, [url_path], [children]}.
# Top-level order: Master, Frontdesk, Students, Fee Management, Transport, Administration, Certificates.
TREE = [
    {'code': 'master', 'label': 'Master', 'children': [
        {'code': 'master.data', 'label': 'Master Data', 'children': [
            {'code': 'master.data.classes', 'label': 'Class Master', 'url_path': '/masters/classes'},
            {'code': 'master.data.sec_master', 'label': 'Sec Master', 'url_path': '/masters/sec-master'},
            {'code': 'master.data.sections', 'label': 'Class Section Master', 'url_path': '/masters/sections'},
            {'code': 'master.data.sessions', 'label': 'Session Master', 'url_path': '/masters/sessions'},
            {'code': 'master.data.school_info', 'label': 'School Info', 'url_path': '/masters/school-info'},
            {'code': 'master.data.houses', 'label': 'House Master', 'url_path': '/masters/houses'},
            {'code': 'master.data.blood_groups', 'label': 'Blood Group Master', 'url_path': '/masters/blood-groups'},
            {'code': 'master.data.categories', 'label': 'Category Master', 'url_path': '/masters/categories'},
            {'code': 'master.data.religions', 'label': 'Religion Master', 'url_path': '/masters/religions'},
            {'code': 'master.data.castes', 'label': 'Caste Master', 'url_path': '/masters/castes'},
            {'code': 'master.data.attendance_status', 'label': 'Attendance Master', 'url_path': '/masters/attendance-status'},
            {'code': 'master.data.certificates', 'label': 'Certificate Master', 'url_path': '/masters/certificates'},
        ]},
        {'code': 'master.logs', 'label': 'Activity & Audit', 'children': [
            {'code': 'master.logs.activity', 'label': 'Activity Log', 'url_path': '/masters/activity-log'},
        ]},
    ]},
    {'code': 'frontdesk', 'label': 'Frontdesk', 'children': [
        {'code': 'frontdesk.halfday', 'label': 'Half Day', 'children': [
            {'code': 'frontdesk.halfday.add', 'label': 'Half Day', 'url_path': '/frontdesk/half-day/add'},
            {'code': 'frontdesk.halfday.list', 'label': 'Half Day List', 'url_path': '/frontdesk/half-day/list'},
            {'code': 'frontdesk.halfday.requests', 'label': 'Half Day Requests', 'url_path': '/frontdesk/half-day/requests'},
        ]},
        {'code': 'frontdesk.visitors', 'label': 'Visitors & Feedbacks', 'children': [
            {'code': 'frontdesk.visitors.record', 'label': 'Record Visit', 'url_path': '/frontdesk/visitors'},
            {'code': 'frontdesk.visitors.feedbacks', 'label': 'View Feedback', 'url_path': '/frontdesk/feedbacks'},
            {'code': 'frontdesk.visitors.short_leave_add', 'label': 'Add Short Leave', 'url_path': '/frontdesk/short-leaves/add'},
            {'code': 'frontdesk.visitors.short_leave_list', 'label': 'List Short Leaves', 'url_path': '/frontdesk/short-leaves/list'},
        ]},
        {'code': 'frontdesk.enquiry', 'label': 'Admission Enquiry', 'children': [
            {'code': 'frontdesk.enquiry.query', 'label': 'Admission Query', 'url_path': '/frontdesk/enquiry/query'},
        ]},
        {'code': 'frontdesk.hrm', 'label': 'HRM', 'children': [
            {'code': 'frontdesk.hrm.add', 'label': 'Add HRM', 'url_path': '/frontdesk/hrm/add'},
            {'code': 'frontdesk.hrm.list', 'label': 'List HRM', 'url_path': '/frontdesk/hrm/list'},
            {'code': 'frontdesk.hrm.letter', 'label': 'Add Letter', 'url_path': '/frontdesk/hrm/letter'},
        ]},
    ]},
    {'code': 'students', 'label': 'Students', 'children': [
        {'code': 'students.admission', 'label': 'New Admission', 'children': [
            {'code': 'students.admission.list', 'label': 'Admission List', 'url_path': '/students/admissions'},
            {'code': 'students.admission.dynamic_report', 'label': 'Dynamic Report', 'url_path': '/students/dynamic-report'},
            {'code': 'students.admission.change_no', 'label': 'Change Adm. No.', 'url_path': '/students/change-admission-no'},
        ]},
        {'code': 'students.utility', 'label': 'Student Utility', 'children': [
            {'code': 'students.utility.search', 'label': 'Search Student', 'url_path': '/students/search'},
            {'code': 'students.utility.admit_card', 'label': 'Admit Card', 'url_path': '/students/admit-card'},
            {'code': 'students.utility.id_card', 'label': 'ID Card', 'url_path': '/students/id-card'},
            {'code': 'students.utility.edit_master', 'label': 'Student Edit Master', 'url_path': '/students/edit-master'},
            {'code': 'students.utility.change_section', 'label': 'Change Section', 'url_path': '/students/change-section'},
            {'code': 'students.utility.sibling', 'label': 'Create Sibling', 'url_path': '/students/sibling'},
        ]},
        {'code': 'students.promote', 'label': 'Promote / Demote', 'children': [
            {'code': 'students.promote.promote', 'label': 'Promote Student', 'url_path': '/students/promote'},
            {'code': 'students.promote.demote', 'label': 'Demote Student', 'url_path': '/students/demote'},
        ]},
        {'code': 'students.reports', 'label': 'Student Reports', 'children': [
            {'code': 'students.reports.strength', 'label': 'Class-wise Strength', 'url_path': '/students/reports/strength'},
            {'code': 'students.reports.list', 'label': 'Student List', 'url_path': '/students/reports/list'},
            {'code': 'students.reports.cancelled', 'label': 'Cancelled Admissions', 'url_path': '/students/reports/cancelled'},
            {'code': 'students.reports.tc', 'label': 'TC Issued', 'url_path': '/students/reports/tc'},
        ]},
    ]},
    {'code': 'feemgmt', 'label': 'Fee Management', 'children': [
        {'code': 'feemgmt.pay', 'label': 'Collect Fee', 'children': [
            {'code': 'feemgmt.pay.payfee', 'label': 'Collect Fee', 'url_path': '/feemgmt/pay-fee'},
        ]},
        {'code': 'feemgmt.setup', 'label': 'Fee Configuration', 'children': [
            {'code': 'feemgmt.setup.heads',      'label': 'Fee Heads',           'url_path': '/fees/heads'},
            {'code': 'feemgmt.setup.structure',  'label': 'Fee Structure',       'url_path': '/fees/structure'},
            {'code': 'feemgmt.setup.discounts',  'label': 'Discount Setup',      'url_path': '/fees/setup/discounts'},
            {'code': 'feemgmt.setup.additional', 'label': 'Additional Head',     'url_path': '/fees/setup/additional'},
            {'code': 'feemgmt.setup.deposit',    'label': 'Deposit Management',  'url_path': '/fees/setup/deposit'},
        ]},
        {'code': 'feemgmt.inventory', 'label': 'Book Inventory', 'children': [
            {'code': 'feemgmt.inventory.dashboard',  'label': 'Dashboard',          'url_path': '/feemgmt/inventory/dashboard'},
            {'code': 'feemgmt.inventory.books',      'label': 'Books',              'url_path': '/feemgmt/inventory/books'},
            {'code': 'feemgmt.inventory.categories', 'label': 'Categories',         'url_path': '/feemgmt/inventory/categories'},
            {'code': 'feemgmt.inventory.authors',    'label': 'Authors',            'url_path': '/feemgmt/inventory/authors'},
            {'code': 'feemgmt.inventory.publishers', 'label': 'Publishers',         'url_path': '/feemgmt/inventory/publishers'},
            {'code': 'feemgmt.inventory.stock',      'label': 'Stock Transactions', 'url_path': '/feemgmt/inventory/stock'},
            {'code': 'feemgmt.inventory.reports',    'label': 'Inventory Reports',  'url_path': '/feemgmt/inventory/reports'},
        ]},
        {'code': 'feemgmt.uniforms', 'label': 'Uniform Management', 'children': [
            {'code': 'feemgmt.uniforms.master',   'label': 'Uniform Items',    'url_path': '/fees/uniforms'},
            {'code': 'feemgmt.uniforms.sell',     'label': 'Sell Uniforms',    'url_path': '/fees/uniforms/sell'},
            {'code': 'feemgmt.uniforms.tracking', 'label': 'Sales Tracking',   'url_path': '/fees/uniforms/tracking'},
            {'code': 'feemgmt.uniforms.returns',  'label': 'Return Uniform',   'url_path': '/fees/uniforms/returns'},
            {'code': 'feemgmt.uniforms.reports',  'label': 'Uniform Reports',  'url_path': '/fees/uniforms/reports'},
        ]},
        {'code': 'feemgmt.ledger', 'label': 'Ledger & History', 'children': [
            {'code': 'feemgmt.ledger.summary',     'label': 'Fee Summary',           'url_path': '/feemgmt/fee-summary'},
            {'code': 'feemgmt.ledger.transaction', 'label': 'Transaction Report',    'url_path': '/feemgmt/fee-transaction'},
            {'code': 'feemgmt.ledger.receipts',    'label': 'Receipt History',       'url_path': '/fees/receipts'},
            {'code': 'feemgmt.ledger.ledger',      'label': 'Student Ledger',        'url_path': '/fees/ledger'},
            {'code': 'feemgmt.ledger.defaulter',   'label': 'Defaulter Report',      'url_path': '/feemgmt/defaulter-report'},
            {'code': 'feemgmt.ledger.discount_approvals', 'label': 'Discount Approvals', 'url_path': '/feemgmt/discount-approvals'},
        ]},
        {'code': 'feemgmt.reports', 'label': 'Reports', 'children': [
            {'code': 'feemgmt.reports.daily', 'label': 'Daily Collection', 'url_path': '/fees/reports/daily'},
            {'code': 'feemgmt.reports.monthly', 'label': 'Monthly Collection', 'url_path': '/fees/reports/monthly'},
            {'code': 'feemgmt.reports.classwise', 'label': 'Class-wise Collection', 'url_path': '/fees/reports/classwise'},
            {'code': 'feemgmt.reports.headwise', 'label': 'Head-wise Collection', 'url_path': '/fees/reports/headwise'},
            {'code': 'feemgmt.reports.payment_mode', 'label': 'Payment Mode Report', 'url_path': '/fees/reports/payment-mode'},
            {'code': 'feemgmt.reports.discount', 'label': 'Discount Report', 'url_path': '/fees/reports/discount'},
            {'code': 'feemgmt.reports.defaulters', 'label': 'Fee Defaulters', 'url_path': '/fees/defaulters'},
            {'code': 'feemgmt.reports.defaulters_datewise', 'label': 'Defaulter Date-wise', 'url_path': '/fees/defaulters/datewise'},
            {'code': 'feemgmt.reports.cheque', 'label': 'Cheque Status Report', 'url_path': '/fees/reports/cheque'},
            {'code': 'feemgmt.reports.audit', 'label': 'Audit Log Report', 'url_path': '/fees/reports/audit'},
        ]},
    ]},
    {'code': 'transport', 'label': 'Transport', 'children': [
        {'code': 'transport.setup', 'label': 'Transport Setup', 'children': [
            {'code': 'transport.setup.bus', 'label': 'Vehicle Master', 'url_path': '/transport/setup/bus'},
            {'code': 'transport.setup.routes', 'label': 'Route Master', 'url_path': '/transport/routes'},
            {'code': 'transport.setup.stop', 'label': 'Stop Master', 'url_path': '/transport/setup/stop'},
            {'code': 'transport.setup.promote', 'label': 'Promote Route / Stop', 'url_path': '/transport/setup/promote'},
            {'code': 'transport.setup.vehicle_details', 'label': 'Vehicle Company / Model', 'url_path': '/transport/setup/vehicle-details'},
        ]},
        {'code': 'transport.students', 'label': 'Students', 'children': [
            {'code': 'transport.students.using', 'label': 'Using Transport', 'url_path': '/transport/students'},
            {'code': 'transport.students.not_using', 'label': 'Not Using Transport', 'url_path': '/transport/students/not-using'},
            {'code': 'transport.students.apply', 'label': 'Apply Transport', 'url_path': '/transport/apply'},
        ]},
        {'code': 'transport.listing', 'label': 'Listings & Attendance', 'children': [
            {'code': 'transport.listing.buswise', 'label': 'Bus-wise List', 'url_path': '/transport/listing/buswise'},
            {'code': 'transport.listing.routewise', 'label': 'Route-wise List', 'url_path': '/transport/listing/routewise'},
            {'code': 'transport.listing.stopwise', 'label': 'Stop-wise List', 'url_path': '/transport/listing/stopwise'},
            {'code': 'transport.listing.bus_count', 'label': 'Bus-wise Count', 'url_path': '/transport/listing/bus-count'},
            {'code': 'transport.listing.attendance', 'label': 'Transport Attendance', 'url_path': '/transport/attendance'},
        ]},
    ]},
    {'code': 'administration', 'label': 'Administration', 'children': [
        {'code': 'administration.salary', 'label': 'Salary', 'children': [
            {'code': 'administration.salary.detail', 'label': 'Salary Detail', 'url_path': '/administration/salary-detail'},
            {'code': 'administration.salary.generate', 'label': 'Generate Salary', 'url_path': '/administration/generate-salary'},
            {'code': 'administration.salary.bankletter', 'label': 'Bank Letter', 'url_path': '/administration/bank-letter'},
        ]},
        {'code': 'administration.accounting', 'label': 'Accounting', 'children': [
            {'code': 'administration.accounting.daily_expense', 'label': 'Daily Expense', 'url_path': '/administration/daily-expense'},
        ]},
    ]},
    {'code': 'certificates', 'label': 'Certificates', 'children': [
        {'code': 'certificates.character', 'label': 'Character Certificate', 'url_path': '/certificates/character'},
        {'code': 'certificates.transfer', 'label': 'Transfer Certificate',   'url_path': '/certificates/transfer'},
        {'code': 'certificates.bonafide', 'label': 'Bonafide Certificate',   'url_path': '/certificates/bonafide'},
    ]},
]


class Command(BaseCommand):
    help = 'Seed the central Menu master list for the Fees Panel.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Print the diff without writing.')

    def handle(self, *args, **options):
        dry = options['dry_run']
        self.seen = set()
        self.created = 0
        self.updated = 0
        self.unchanged = 0

        self._walk(TREE, parent=None, dry=dry)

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
                    if not dry:
                        for k, v in fields.items():
                            setattr(obj, k, v)
                        obj.save()
                else:
                    self.unchanged += 1

            self._walk(node.get('children', []), parent=(obj or parent), dry=dry)
