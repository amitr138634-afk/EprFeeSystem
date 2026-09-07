from django.db import models
from apps.students.models import ClassMaster, SectionMaster
from apps.staff.models import Staff


class Subject(models.Model):
    """Subject Master - session-scoped subjects list"""
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive')]

    name = models.CharField(max_length=100)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    session = models.CharField(max_length=10, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'subjects'
        ordering = ['name']

    def __str__(self):
        return self.name


class Period(models.Model):
    """Period Master - Time slots for timetable"""
    name = models.CharField(max_length=50)  # e.g., "Period 1", "Break", "Lunch"
    start_time = models.TimeField()
    end_time = models.TimeField()
    period_order = models.IntegerField(default=0, help_text='Display order')
    is_break = models.BooleanField(default=False, help_text='Is this a break period?')
    status = models.BooleanField(default=True, help_text='Active/Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'periods'
        ordering = ['period_order']

    def __str__(self):
        return f'{self.name} ({self.start_time.strftime("%H:%M")}-{self.end_time.strftime("%H:%M")})'
    
    @property
    def duration_minutes(self):
        """Calculate duration in minutes"""
        from datetime import datetime, timedelta
        start = datetime.combine(datetime.today(), self.start_time)
        end = datetime.combine(datetime.today(), self.end_time)
        duration = end - start
        return int(duration.total_seconds() / 60)


class Timetable(models.Model):
    DAYS = [
        ('MON', 'Monday'), ('TUE', 'Tuesday'), ('WED', 'Wednesday'),
        ('THU', 'Thursday'), ('FRI', 'Friday'), ('SAT', 'Saturday'),
    ]

    class_id = models.ForeignKey(ClassMaster, on_delete=models.CASCADE, related_name='timetables')
    # M2M to SectionMaster directly (real SectionMaster ids) — class_id
    # above already pins the class, so no ambiguity in "which Section A"
    # without going through ClassSectionMaster; every table in this app
    # stores class_id/sec_id as the real ClassMaster/SectionMaster ids,
    # no exceptions.
    sec_id = models.ManyToManyField(SectionMaster, blank=True, related_name='timetables')
    day = models.CharField(max_length=3, choices=DAYS)
    period = models.ForeignKey(Period, on_delete=models.CASCADE, related_name='timetable_entries')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, null=True, blank=True)
    teacher = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True, blank=True)
    room = models.CharField(max_length=20, blank=True)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'timetable'
        ordering = ['day', 'period__period_order']

    def __str__(self):
        sections_str = ', '.join([s.section for s in self.sec_id.all()]) if self.sec_id.exists() else 'All'
        return f'{self.class_id.class_name} ({sections_str}) - {self.day} - {self.period}'


class SubstituteTeacher(models.Model):
    original_teacher = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='substitute_for')
    substitute_teacher = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name='substitutions')
    timetable = models.ForeignKey(Timetable, on_delete=models.CASCADE)
    date = models.DateField()
    reason = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'substitute_teachers'
        # A given class-section-day-period slot (== one Timetable row) can
        # only ever have ONE substitute on a given date — previously
        # unconstrained, which let two different substitutes get saved for
        # the exact same slot with no warning (reported live). DB-level
        # backstop; SubstituteTeacherSerializer.validate() gives the
        # friendly error before this constraint would ever be hit.
        unique_together = ['timetable', 'date']
