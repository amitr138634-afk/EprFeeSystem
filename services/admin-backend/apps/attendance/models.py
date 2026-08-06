from django.db import models
from apps.students.models import Student
from apps.staff.models import Staff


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
    STATUS_CHOICES = [
        ('present', 'Present'),
        ('absent', 'Absent'),
        ('late', 'Late'),
        ('half_day', 'Half Day'),
        ('leave', 'On Leave'),
        ('holiday', 'Holiday'),
    ]

    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='attendances')
    date = models.DateField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='present')
    check_in = models.TimeField(null=True, blank=True)
    check_out = models.TimeField(null=True, blank=True)
    remarks = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'staff_attendance'
        unique_together = ['staff', 'date']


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

    class Meta:
        db_table = 'holidays'
        ordering = ['date']
 