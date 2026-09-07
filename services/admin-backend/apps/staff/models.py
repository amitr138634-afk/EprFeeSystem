from django.db import models


class Department(models.Model):
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive')]
    
    name = models.CharField(max_length=100)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'departments'

    def __str__(self):
        return self.name


class Designation(models.Model):
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive')]
    
    name = models.CharField(max_length=100)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'designations'

    def __str__(self):
        return self.name


class DepartmentDesignation(models.Model):
    """Maps departments to their allowed designations"""
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive')]
    
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='department_designations')
    designations = models.ManyToManyField(Designation, related_name='department_mappings')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'department_designations'
        unique_together = ['department']

    def __str__(self):
        return f"{self.department.name} - Designations"


class Staff(models.Model):
    GENDER_CHOICES = [('M', 'Male'), ('F', 'Female'), ('O', 'Other')]
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive'), ('resigned', 'Resigned')]
    STAFF_TYPE_CHOICES = [('teaching', 'Teaching'), ('non_teaching', 'Non-Teaching')]
    MARITAL_STATUS_CHOICES = [('single', 'Single'), ('married', 'Married'), ('divorced', 'Divorced'), ('widowed', 'Widowed')]

    # Personal Information
    employee_id = models.CharField(max_length=20, unique=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=15)
    alternate_phone = models.CharField(max_length=15, blank=True)
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=1, choices=GENDER_CHOICES)
    blood_group = models.ForeignKey('students.BloodGroupMaster', on_delete=models.SET_NULL, null=True, blank=True, related_name='staff')
    aadhar_no = models.CharField(max_length=12, blank=True)
    pan_no = models.CharField(max_length=10, blank=True)
    photo = models.ImageField(upload_to='staff_photos/', null=True, blank=True)
    aadhar_card = models.FileField(upload_to='staff_documents/aadhar/', null=True, blank=True)
    pan_card = models.FileField(upload_to='staff_documents/pan/', null=True, blank=True)
    address = models.TextField()
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    pincode = models.CharField(max_length=10, blank=True)

    # Bank Information
    bank_name = models.CharField(max_length=100, blank=True)
    bank_account = models.CharField(max_length=20, blank=True)
    bank_ifsc = models.CharField(max_length=15, blank=True)
    salary = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Family Information
    father_or_husband_name = models.CharField(max_length=100, blank=True)
    mother_name = models.CharField(max_length=100, blank=True)
    marital_status = models.CharField(max_length=10, choices=MARITAL_STATUS_CHOICES, default='single')
    spouse_name = models.CharField(max_length=100, blank=True)
    emergency_contact_person = models.CharField(max_length=100, blank=True)
    emergency_contact_number = models.CharField(max_length=15, blank=True)

    # Employment Information
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, related_name='staff')
    designation = models.ForeignKey(Designation, on_delete=models.SET_NULL, null=True, related_name='staff_set')
    staff_type = models.CharField(max_length=15, choices=STAFF_TYPE_CHOICES, default='teaching')
    class_id = models.ForeignKey('students.ClassMaster', on_delete=models.SET_NULL, null=True, blank=True, related_name='class_teachers')
    sec_id = models.ForeignKey('students.SectionMaster', on_delete=models.SET_NULL, null=True, blank=True, related_name='section_teachers')
    # Which subjects this staff member teaches (Timetable's Subject master) —
    # independent of class_id/sec_id (being a Class Teacher).
    # Drives which subjects show up for them in the Teacher App's Marks
    # Feeding subject picker.
    subjects = models.ManyToManyField('timetable.Subject', blank=True, related_name='teachers')
    joining_date = models.DateField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    qualification = models.CharField(max_length=200, blank=True)
    experience_years = models.IntegerField(default=0)
    # Manager-role approval chain (Attendance module) — who this staff member
    # reports to, for scoping a Manager's view to their own direct reports
    # (same restriction shape as _teacher_scope_or_error's class-section scoping).
    reporting_manager = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='direct_reports')

    # Teacher-app login credentials (stored as plain text for now, per requirement).
    username = models.CharField(max_length=50, blank=True)
    password = models.CharField(max_length=128, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'staff'
        ordering = ['first_name', 'last_name']

    def __str__(self):
        return f'{self.first_name} {self.last_name} ({self.employee_id})'

    @property
    def full_name(self):
        return f'{self.first_name} {self.last_name}'


class Shift(models.Model):
    """Time structure only ("when") — grace/late/early/OT threshold rules live
    on AttendancePolicy instead ("how attendance is judged"), so a shift's
    time definition and its attendance rules can vary/be reused independently.
    `grace_minutes` (original field) is kept for backward compatibility with
    existing rows/UI; AttendancePolicy.grace_period_minutes is what the new
    calculation engine actually reads."""
    name = models.CharField(max_length=50)
    start_time = models.TimeField()
    end_time = models.TimeField()
    grace_minutes = models.IntegerField(default=10)
    is_default = models.BooleanField(default=False)
    code = models.CharField(max_length=20, blank=True)
    break_start = models.TimeField(null=True, blank=True)
    break_end = models.TimeField(null=True, blank=True)
    break_duration_minutes = models.IntegerField(null=True, blank=True)
    min_working_hours = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    half_day_hours = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    full_day_hours = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    # Explicit flag rather than inferring from end_time < start_time, so the
    # calculation engine's overnight window logic only activates when an
    # admin has deliberately said so.
    is_overnight = models.BooleanField(default=False)
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='shifts')
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'shifts'

    def __str__(self):
        return f'{self.name} ({self.start_time} - {self.end_time})'


class ShiftAssignment(models.Model):
    """Which shift a staff member is on, for a date range. Multiple rows per
    staff over time (permanent re-assignment, a temporary cover shift, or a
    one-off date-wise change) — the calculation engine always resolves
    "the effective shift for (staff, date)" from this table rather than a
    single Staff.shift FK, so shift history and future-dated changes both
    work without special-casing."""
    ASSIGNMENT_TYPE_CHOICES = [('permanent', 'Permanent'), ('temporary', 'Temporary'), ('date_wise', 'Date-wise')]
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive'), ('cancelled', 'Cancelled')]

    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='shift_assignments')
    shift = models.ForeignKey(Shift, on_delete=models.CASCADE, related_name='assignments')
    effective_from = models.DateField()
    effective_to = models.DateField(null=True, blank=True, help_text='Blank = ongoing')
    assignment_type = models.CharField(max_length=10, choices=ASSIGNMENT_TYPE_CHOICES, default='permanent')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    created_by = models.IntegerField(null=True, blank=True, help_text='User id who made this assignment')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'shift_assignments'
        ordering = ['-effective_from']
        indexes = [models.Index(fields=['staff', 'effective_from'])]

    def __str__(self):
        return f'{self.staff.full_name} -> {self.shift.name} from {self.effective_from}'

    @classmethod
    def get_effective_shift(cls, staff_id, date):
        """The shift that applies to this staff member on this date, or None
        if none assigned. Most-recently-created active row wins if overlap
        somehow slips past serializer validation."""
        row = (
            cls.objects.filter(staff_id=staff_id, status='active', effective_from__lte=date)
            .filter(models.Q(effective_to__isnull=True) | models.Q(effective_to__gte=date))
            .select_related('shift')
            .order_by('-effective_from', '-created_at')
            .first()
        )
        return row.shift if row else None


class WeeklyOff(models.Model):
    """Configurable weekly-off rule. Scope is most-specific-wins: a
    staff-specific row beats a shift-specific row beats a department-specific
    row beats the global (all-null) default. `days` is a plain list of
    weekday ints (Monday=0 .. Sunday=6, Python's `date.weekday()` convention)
    for the simple case; `rotation_pattern` allows an alternating schedule
    (e.g. alternate Saturdays) without hard-coding that specific pattern."""
    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, null=True, blank=True, related_name='weekly_offs')
    department = models.ForeignKey(Department, on_delete=models.CASCADE, null=True, blank=True, related_name='weekly_offs')
    shift = models.ForeignKey(Shift, on_delete=models.CASCADE, null=True, blank=True, related_name='weekly_offs')
    days = models.JSONField(default=list, help_text='List of weekday ints, Monday=0..Sunday=6')
    is_rotational = models.BooleanField(default=False)
    rotation_pattern = models.JSONField(null=True, blank=True, help_text='e.g. {"week_1": [5,6], "week_2": [6]}')
    effective_from = models.DateField(null=True, blank=True)
    effective_to = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'weekly_offs'

    def __str__(self):
        scope = self.staff.full_name if self.staff_id else (self.department.name if self.department_id else (self.shift.name if self.shift_id else 'Global'))
        return f'Weekly Off ({scope})'


class AttendancePolicy(models.Model):
    """The configurable rule engine the spec asks for — grace/late/early/OT
    thresholds and the late-marks-to-half-day penalty rule, resolved per
    staff -> shift -> department -> global default (same specificity-wins
    scoping as WeeklyOff). The calculation engine never hard-codes these
    numbers; it always reads the most specific active policy for the day."""
    PENALTY_CHOICES = [('none', 'None'), ('half_day', 'Half Day'), ('full_day', 'Full Day')]

    name = models.CharField(max_length=100)
    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, null=True, blank=True, related_name='attendance_policies')
    department = models.ForeignKey(Department, on_delete=models.CASCADE, null=True, blank=True, related_name='attendance_policies')
    shift = models.ForeignKey(Shift, on_delete=models.CASCADE, null=True, blank=True, related_name='attendance_policies')
    grace_period_minutes = models.IntegerField(default=10)
    late_after_minutes = models.IntegerField(default=0, help_text='Minutes past grace period before counted late')
    early_leaving_after_minutes = models.IntegerField(default=0)
    late_marks_before_half_day = models.IntegerField(null=True, blank=True, help_text='e.g. 3 late marks = 1 half day')
    late_penalty_type = models.CharField(max_length=10, choices=PENALTY_CHOICES, default='none')
    min_ot_minutes = models.IntegerField(default=30, help_text='Minimum overtime duration to count')
    ot_rounding_minutes = models.IntegerField(default=0, help_text='Round OT to nearest N minutes (0 = no rounding)')
    ot_requires_approval = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    effective_from = models.DateField(null=True, blank=True)
    effective_to = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'attendance_policies'
        ordering = ['-created_at']

    def __str__(self):
        return self.name

    @classmethod
    def get_effective_policy(cls, staff_id=None, shift_id=None, department_id=None, date=None):
        """Most-specific active policy for the given scope, or None."""
        base = cls.objects.filter(is_active=True)
        if date:
            base = base.filter(models.Q(effective_from__isnull=True) | models.Q(effective_from__lte=date))
            base = base.filter(models.Q(effective_to__isnull=True) | models.Q(effective_to__gte=date))
        for filters in (
            {'staff_id': staff_id} if staff_id else None,
            {'shift_id': shift_id} if shift_id else None,
            {'department_id': department_id} if department_id else None,
            {'staff__isnull': True, 'shift__isnull': True, 'department__isnull': True},
        ):
            if filters is None:
                continue
            policy = base.filter(**filters).order_by('-created_at').first()
            if policy:
                return policy
        return None


class LeaveType(models.Model):
    name = models.CharField(max_length=50)
    code = models.CharField(max_length=10, unique=True)
    days_allowed = models.IntegerField(default=0)
    is_paid = models.BooleanField(default=True)

    class Meta:
        db_table = 'leave_types'

    def __str__(self):
        return self.name


class LeaveRequest(models.Model):
    STATUS_CHOICES = [('pending', 'Pending'), ('approved', 'Approved'), ('rejected', 'Rejected')]

    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='leave_requests')
    leave_type = models.ForeignKey(LeaveType, on_delete=models.CASCADE)
    from_date = models.DateField()
    to_date = models.DateField()
    reason = models.TextField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    approved_by = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True, blank=True, related_name='approvals')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'leave_requests'
