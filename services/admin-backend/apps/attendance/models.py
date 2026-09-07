from django.db import models
from apps.students.models import Student
from apps.staff.models import Staff, Shift, Department


class StudentAttendance(models.Model):
    # Short codes, not full text — matches the fee panel's Half Day and other
    # attendance-style status fields elsewhere in this codebase.
    STATUS_CHOICES = [
        ('P', 'Present'),
        ('A', 'Absent'),
        ('L', 'Late'),
        ('HD', 'Half Day'),
        ('LV', 'Leave'),
    ]

    # Field named `stu` (not `student`) so Django's default FK column-naming
    # (`<field>_id`) produces the exact `stu_id` column requested, without a
    # confusing explicit db_column override.
    stu = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='attendances')
    date = models.DateField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='P')
    remarks = models.CharField(max_length=200, blank=True)
    marked_by = models.IntegerField(null=True, blank=True)
    # Active session at the time attendance was marked (e.g. '2025-2026') —
    # same blank-default CharField convention as DateSheet/Homework/
    # StudentNotice in apps/academics. Student rosters are already
    # session-scoped (SessionScopedMixin), so without this, attendance rows
    # aren't tied to any session and bleed across session switches.
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'student_attendance'
        unique_together = ['stu', 'date']

    def __str__(self):
        return f'{self.stu} - {self.date} - {self.status}'


class StaffAttendance(models.Model):
    # Original choices untouched; new ones appended so existing rows/UI never
    # break. `status` widened to 15 chars to fit 'missing_punch'/'work_from_home'.
    STATUS_CHOICES = [
        ('present', 'Present'),
        ('absent', 'Absent'),
        ('late', 'Late'),
        ('half_day', 'Half Day'),
        ('leave', 'On Leave'),
        ('holiday', 'Holiday'),
        ('missing_punch', 'Missing Punch'),
        ('on_duty', 'On Duty'),
        ('work_from_home', 'Work From Home'),
        ('weekly_off', 'Weekly Off'),
    ]
    SOURCE_CHOICES = [
        ('manual', 'Manual'), ('biometric', 'Biometric'), ('mobile', 'Mobile'),
        ('web', 'Web'), ('api', 'API'), ('system', 'System'),
    ]

    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='attendances')
    date = models.DateField()
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='present')
    check_in = models.TimeField(null=True, blank=True)
    check_out = models.TimeField(null=True, blank=True)
    remarks = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    # Attendance-engine fields (populated by apps.attendance.services.calculation_engine)
    shift = models.ForeignKey(Shift, on_delete=models.SET_NULL, null=True, blank=True, related_name='staff_attendance_records', help_text='Shift resolved for this staff/date at calculation time')
    working_hours = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    break_hours = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    late_minutes = models.IntegerField(default=0)
    early_leaving_minutes = models.IntegerField(default=0)
    overtime_minutes = models.IntegerField(default=0)
    is_regularized = models.BooleanField(default=False)
    marked_by = models.IntegerField(null=True, blank=True, help_text='User id who marked/last edited this record')
    source = models.CharField(max_length=10, choices=SOURCE_CHOICES, default='manual')

    class Meta:
        db_table = 'staff_attendance'
        unique_together = ['staff', 'date']


class AttendancePunch(models.Model):
    """Raw punch log — one row per check-in/out/break event, from any source.
    StaffAttendance.check_in/check_out remain the convenient first-in/last-out
    summary (recomputed from these rows), but this table is the source of
    truth for how many times someone punched and where the punch came from."""
    PUNCH_TYPE_CHOICES = [('in', 'In'), ('out', 'Out'), ('break_out', 'Break Out'), ('break_in', 'Break In')]
    SOURCE_CHOICES = [
        ('manual', 'Manual'), ('biometric', 'Biometric'), ('mobile', 'Mobile'),
        ('web', 'Web'), ('api', 'API'),
    ]

    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='punches')
    timestamp = models.DateTimeField()
    punch_type = models.CharField(max_length=10, choices=PUNCH_TYPE_CHOICES)
    source = models.CharField(max_length=10, choices=SOURCE_CHOICES, default='manual')
    device_info = models.CharField(max_length=200, blank=True)
    # The LOGICAL attendance day this punch belongs to — for an overnight
    # shift this can differ from timestamp.date() (e.g. a 6 AM checkout on
    # calendar-day D+1 still belongs to the shift that started on day D).
    # Stamped by the calculation engine at write time, never left to be
    # re-derived ad hoc by every reader.
    attendance_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attendance_punches'
        unique_together = ['staff', 'timestamp', 'punch_type', 'source']
        indexes = [models.Index(fields=['staff', 'attendance_date'])]
        ordering = ['timestamp']

    def __str__(self):
        return f'{self.staff.full_name} {self.punch_type} @ {self.timestamp}'


class AttendanceRegularization(models.Model):
    """Employee self-service correction request (e.g. "forgot to punch out").
    Approval updates the day's StaffAttendance check-in/out, re-runs the
    calculation engine, and is written to AttendanceAuditLog — attendance is
    never silently overwritten."""
    STATUS_CHOICES = [('pending', 'Pending'), ('approved', 'Approved'), ('rejected', 'Rejected')]

    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='regularization_requests')
    date = models.DateField()
    existing_check_in = models.TimeField(null=True, blank=True)
    existing_check_out = models.TimeField(null=True, blank=True)
    requested_check_in = models.TimeField(null=True, blank=True)
    requested_check_out = models.TimeField(null=True, blank=True)
    reason = models.TextField()
    attachment = models.FileField(upload_to='attendance_regularization/', null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    reviewed_by = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_regularizations')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_comment = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attendance_regularizations'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.staff.full_name} - {self.date} ({self.status})'


class OvertimeApproval(models.Model):
    """Approval wrapper around the overtime the calculation engine computed
    for one attendance day. Auto-created 'approved' when the resolved
    AttendancePolicy doesn't require approval, so every OT minute — approved
    automatically or by a person — has a uniform audit trail."""
    STATUS_CHOICES = [('pending', 'Pending'), ('approved', 'Approved'), ('rejected', 'Rejected')]

    staff_attendance = models.ForeignKey(StaffAttendance, on_delete=models.CASCADE, related_name='overtime_approvals')
    overtime_minutes = models.IntegerField(help_text='Snapshot of computed OT at request time')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    approver = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True, blank=True, related_name='overtime_approvals_given')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    comment = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'overtime_approvals'
        ordering = ['-created_at']

    def __str__(self):
        return f'OT {self.overtime_minutes}min - {self.staff_attendance} ({self.status})'


class AttendanceAuditLog(models.Model):
    """Every attendance mutation writes one row here via
    apps.attendance.services.audit.log_attendance_change() — manual edits,
    bulk-mark, regularization approvals, and the calculation engine's own
    auto-writes are all recorded, so nothing overwrites attendance silently."""
    staff_attendance = models.ForeignKey(StaffAttendance, on_delete=models.CASCADE, null=True, blank=True, related_name='audit_logs')
    regularization = models.ForeignKey(AttendanceRegularization, on_delete=models.CASCADE, null=True, blank=True, related_name='audit_logs')
    action = models.CharField(max_length=30, help_text="e.g. manual_edit, regularization_approved, bulk_mark, auto_calc")
    field_name = models.CharField(max_length=50, blank=True)
    old_value = models.TextField(blank=True)
    new_value = models.TextField(blank=True)
    changed_by = models.IntegerField(null=True, blank=True, help_text='User id')
    reason = models.TextField(blank=True)
    ip_address = models.CharField(max_length=45, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attendance_audit_logs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.action} on {self.staff_attendance_id} @ {self.created_at}'


class Holiday(models.Model):
    HOLIDAY_TYPE_CHOICES = [
        ('public', 'Public Holiday'),
        ('school', 'School Holiday'),
        ('optional', 'Optional Holiday'),
    ]

    name = models.CharField(max_length=100)
    date = models.DateField(unique=True)
    holiday_type = models.CharField(max_length=10, choices=HOLIDAY_TYPE_CHOICES, default='public')
    description = models.TextField(blank=True)
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='holidays', help_text='Blank = school-wide')

    class Meta:
        db_table = 'holidays'
        ordering = ['date']
 