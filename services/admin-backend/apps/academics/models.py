from django.db import models
from apps.students.models import Student, ClassMaster, ClassSectionMaster, SectionMaster
from apps.timetable.models import Subject
from apps.staff.models import Staff


class ExamType(models.Model):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20)
    max_marks = models.DecimalField(max_digits=5, decimal_places=2)
    passing_marks = models.DecimalField(max_digits=5, decimal_places=2)
    weightage = models.DecimalField(max_digits=5, decimal_places=2, default=100)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'exam_types'

    def __str__(self):
        return f'{self.name} ({self.session})'


# NOTE: SubjectAllocation needs redesign to work with fee-backend structure
# Temporarily disabled - will be fixed in next iteration
# class SubjectAllocation(models.Model):
#     class_ref = models.ForeignKey(ClassMaster, on_delete=models.CASCADE)
#     section = models.ForeignKey(ClassSectionMaster, on_delete=models.CASCADE)
#     subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
#     teacher = models.ForeignKey(Staff, on_delete=models.SET_NULL, null=True)
#     session_year = models.CharField(max_length=10)
#
#     class Meta:
#         db_table = 'subject_allocations'
#         unique_together = ['class_ref', 'section', 'subject', 'session_year']


class StudentSubject(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='subjects')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    session = models.CharField(max_length=10)
    is_elective = models.BooleanField(default=False)

    class Meta:
        db_table = 'student_subjects'
        unique_together = ['student', 'subject', 'session']


class Marks(models.Model):
    """Legacy rows are keyed by (student, subject, exam_type) — the old
    weightage-based report-card flow, untouched. New CCE Marks Feeding rows
    leave exam_type null and use (student, subject_or_co_scholastic_subject,
    test, session) instead; uniqueness for that shape is enforced in
    MarksFeedingGridView's upsert logic rather than a DB constraint, since a
    second unique_together with nullable columns wouldn't reliably catch
    duplicates (NULL never equals NULL in SQL)."""
    GRADE_CHOICES = [
        ('A1', 'A1'), ('A2', 'A2'), ('B1', 'B1'), ('B2', 'B2'),
        ('C1', 'C1'), ('C2', 'C2'), ('D', 'D'), ('E1', 'E1'), ('E2', 'E2'),
    ]

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='marks')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, null=True, blank=True)
    co_scholastic_subject = models.ForeignKey('CoScholasticSubject', on_delete=models.SET_NULL, null=True, blank=True)
    exam_type = models.ForeignKey(ExamType, on_delete=models.CASCADE, null=True, blank=True)
    test = models.ForeignKey('Test', on_delete=models.SET_NULL, null=True, blank=True)
    class_id = models.ForeignKey(ClassMaster, on_delete=models.SET_NULL, null=True, blank=True)
    sec_id = models.ForeignKey(SectionMaster, on_delete=models.SET_NULL, null=True, blank=True)
    session = models.CharField(max_length=10, blank=True)
    marks_obtained = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    grade = models.CharField(max_length=20, blank=True)
    remarks = models.CharField(max_length=200, blank=True)
    is_absent = models.BooleanField(default=False)
    entered_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'marks'
        unique_together = ['student', 'subject', 'exam_type']


class Remark(models.Model):
    """Predefined remark for a class, mapped to one or more of that class's
    sections. Shown as a per-student dropdown column in Marks Feeding; the
    dropdown only lists remarks whose class + section match the grid's
    selected class + section.

    sec_ids holds comma-separated SectionMaster ids (e.g. "3,5") rather than
    a join table — a remark only ever maps to a handful of sections within
    one class, so this is simpler than a separate table."""
    text = models.CharField(max_length=200)
    class_id = models.ForeignKey(ClassMaster, on_delete=models.CASCADE, related_name='remarks')
    sec_ids = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    display_order = models.IntegerField(default=0)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'remarks'
        ordering = ['display_order', 'id']

    def __str__(self):
        return self.text

    def section_id_list(self):
        return [int(x) for x in self.sec_ids.split(',') if x.strip().isdigit()]


class StudentRemark(models.Model):
    """A teacher's remark selection for one student, per test. One remark per
    (student, test, session). remark null = no selection / cleared."""
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='student_remarks')
    test = models.ForeignKey('Test', on_delete=models.CASCADE)
    remark = models.ForeignKey(Remark, on_delete=models.SET_NULL, null=True, blank=True)
    class_id = models.ForeignKey(ClassMaster, on_delete=models.SET_NULL, null=True, blank=True)
    sec_id = models.ForeignKey(SectionMaster, on_delete=models.SET_NULL, null=True, blank=True)
    session = models.CharField(max_length=10, blank=True)
    entered_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_remarks'
        unique_together = ['student', 'test', 'session']


class SignatureMaster(models.Model):
    """Signature images printed on report cards. Principal and Examination IC
    are school-level singletons (one per session); Class Teacher has one
    record per class+section (one per session). The class teacher's name is
    never stored here — it's resolved live from Staff.class_id/sec_id via
    the SignatureSerializer, so reassigning the class teacher updates
    report cards automatically without re-saving this row."""
    DESIGNATION_CHOICES = [
        ('principal', 'Principal'),
        ('examination_ic', 'Examination IC'),
        ('class_teacher', 'Class Teacher'),
    ]
    designation = models.CharField(max_length=20, choices=DESIGNATION_CHOICES)
    class_id = models.ForeignKey(ClassMaster, on_delete=models.CASCADE, null=True, blank=True, related_name='signatures')
    sec_id = models.ForeignKey(SectionMaster, on_delete=models.CASCADE, null=True, blank=True, related_name='signatures')
    original_image = models.ImageField(upload_to='signatures/original/')
    processed_image = models.ImageField(upload_to='signatures/processed/', null=True, blank=True)
    is_active = models.BooleanField(default=True)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'signature_masters'
        constraints = [
            models.UniqueConstraint(
                fields=['designation', 'session'],
                condition=models.Q(designation__in=['principal', 'examination_ic']),
                name='unique_singleton_signature_per_session',
            ),
            models.UniqueConstraint(
                fields=['designation', 'class_id', 'sec_id', 'session'],
                condition=models.Q(designation='class_teacher'),
                name='unique_class_teacher_signature_per_session',
            ),
        ]

    def __str__(self):
        return f'{self.get_designation_display()} ({self.session})'


class GradeScale(models.Model):
    """Grade bands used to compute the overall grade shown on report cards."""
    grade = models.CharField(max_length=5)
    min_percent = models.DecimalField(max_digits=5, decimal_places=2)
    max_percent = models.DecimalField(max_digits=5, decimal_places=2)
    grade_point = models.DecimalField(max_digits=4, decimal_places=2, default=0)
    remark = models.CharField(max_length=100, blank=True)

    class Meta:
        db_table = 'grade_scales'
        ordering = ['-min_percent']

    def __str__(self):
        return f'{self.grade} ({self.min_percent}-{self.max_percent}%)'


# ─────────────────────────────────────────────────────────────────────────────
# CCE — Assign Subject & Test master configuration
# ─────────────────────────────────────────────────────────────────────────────
class Grade(models.Model):
    """Grade Master — one table for both marks-based bands and direct grades.

    Marks Based (``min_marks``/``max_marks`` required) is used to auto-calculate
    a grade from entered marks. Direct Grade (``min_marks``/``max_marks`` null)
    appears as a dropdown option when a teacher assigns a grade without marks.
    Consumers filter by ``grade_type``.
    """
    TYPE_CHOICES = [('marks_based', 'Marks Based'), ('direct', 'Direct Grade')]

    grade_label = models.CharField(max_length=20)
    min_marks = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    max_marks = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    remark = models.CharField(max_length=200, blank=True)
    display_order = models.IntegerField(default=0)
    grade_type = models.CharField(max_length=12, choices=TYPE_CHOICES, default='marks_based')
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'grade_master'
        ordering = ['grade_type', 'display_order', 'id']

    def __str__(self):
        return f'{self.grade_label} ({self.get_grade_type_display()})'


class Test(models.Model):
    """Test Master — tests that become the columns of the Assign Subject & Test grid."""
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20, blank=True)
    display_order = models.IntegerField(default=0)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'tests'
        ordering = ['display_order', 'id']

    def __str__(self):
        return self.name


class TestSchedule(models.Model):
    """Which class-sections a Test applies to. Assigning a test to a class
    (Test Schedule master) auto-expands to every active section of that
    class for the session — see TestScheduleView. Strict: a Test with no
    TestSchedule rows shows for NO class-section in Assign Subject & Test
    until it's explicitly scheduled."""
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name='schedules')
    class_id = models.ForeignKey(ClassMaster, on_delete=models.CASCADE)
    sec_id = models.ForeignKey(SectionMaster, on_delete=models.CASCADE)
    session = models.CharField(max_length=10)
    created_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'test_schedules'
        # class_id must be part of this constraint now that sec_id is a
        # generic SectionMaster id (e.g. "Section A" = id 1 everywhere) —
        # unlike the old ClassSectionMaster-based `section`, sec_id alone no
        # longer implies which class, so (test, sec_id) alone would wrongly
        # collide across different classes' same-lettered sections.
        unique_together = ['test', 'class_id', 'sec_id', 'session']

    def __str__(self):
        return f'{self.test} -> {self.sec_id} ({self.session})'


class CoScholasticSubject(models.Model):
    """Master of co-scholastic activities (Art, Music, Sports, Discipline...) that
    never appear in the timetable. Always graded as Direct Grade. Shown in the
    Co-Scholastic section of every class-section for the active session."""
    name = models.CharField(max_length=100)
    display_order = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'co_scholastic_subjects'
        ordering = ['display_order', 'id']

    def __str__(self):
        return self.name


class SubjectAssignment(models.Model):
    """Evaluation config for one timetable subject in a class-section (mode is per
    subject, shared across all that subject's tests).

    Scholastic subjects use ``marks`` / ``marks_grade``. A subject moved to the
    Co-Scholastic section has ``is_co_scholastic=True`` and mode ``direct`` (no
    test marks)."""
    MODE_CHOICES = [
        ('marks', 'Marks'),
        ('marks_grade', 'Marks Based Grade'),
        ('direct', 'Direct Grade'),
    ]

    class_id = models.ForeignKey(ClassMaster, on_delete=models.CASCADE)
    sec_id = models.ForeignKey(SectionMaster, on_delete=models.CASCADE)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    evaluation_mode = models.CharField(max_length=12, choices=MODE_CHOICES, default='marks')
    is_co_scholastic = models.BooleanField(default=False)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'subject_assignments'
        unique_together = ['class_id', 'sec_id', 'subject', 'session']

    def __str__(self):
        return f'{self.subject} [{self.evaluation_mode}]'


class SubjectTestMark(models.Model):
    """Max marks for one (subject assignment, test) cell of the grid. Absent for
    Direct Grade subjects."""
    assignment = models.ForeignKey(SubjectAssignment, on_delete=models.CASCADE, related_name='test_marks')
    test = models.ForeignKey(Test, on_delete=models.CASCADE)
    max_marks = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)

    class Meta:
        db_table = 'subject_test_marks'
        unique_together = ['assignment', 'test']


class CoScholasticAssignment(models.Model):
    """Which class-sections a Co-Scholastic Subject Master activity applies to.
    A master activity (e.g. Art) only shows up in the Assign Subject & Test
    grid for the class-sections it's been assigned to here — it no longer
    applies to every class-section by default."""
    co_scholastic_subject = models.ForeignKey(CoScholasticSubject, on_delete=models.CASCADE, related_name='assignments')
    class_id = models.ForeignKey(ClassMaster, on_delete=models.CASCADE)
    sec_id = models.ForeignKey(SectionMaster, on_delete=models.CASCADE)
    session = models.CharField(max_length=10)

    class Meta:
        db_table = 'co_scholastic_assignments'
        unique_together = ['co_scholastic_subject', 'class_id', 'sec_id', 'session']

    def __str__(self):
        return f'{self.co_scholastic_subject} - {self.class_id} {self.sec_id}'


# ── Date Sheet & Academic Notices ──────────────────────────────────
# Class / section / subject / test / department are stored denormalized as
# display names (same convention as other admin modules) so listings never
# need a join. Session is auto-scoped by SessionScopedMixin on the views.

class DateSheet(models.Model):
    exam_date = models.DateField()
    class_name = models.CharField(max_length=50)
    section_name = models.CharField(max_length=50, blank=True)
    subject = models.CharField(max_length=100)
    test = models.CharField(max_length=100)
    syllabus = models.TextField(blank=True)
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'date_sheets'
        ordering = ['-exam_date', 'id']

    def __str__(self):
        return f'{self.class_name} - {self.subject} ({self.exam_date})'


class StudentNotice(models.Model):
    """One row per (notice, targeted student) — posting a notice to a class
    of 30 fans out into 30 rows, each carrying its own stu_id. This is
    deliberately denormalized (heading/message/attachment repeated per row)
    so the Student App's read path is a plain `filter(stu_id=...)` with no
    class/section-name matching at all — that matching (Student.class_name
    storing an id vs ClassMaster.class_name storing text, etc.) was the root
    cause of a whole chain of attendance bugs elsewhere in this codebase;
    notices are built to not repeat that. class_id/sec_id are the only
    class/section reference kept (real ClassMaster/SectionMaster ids,
    resolved once at creation time from whatever class/section the caller
    picked) — no denormalized
    class_name/section_name text is stored; the Admin Panel/Teacher App
    resolve display names live via class_display/section_display on the
    serializer. sender stores the posting user's id (central User id for an
    admin, Staff id for a teacher), not their name — same convention as
    `marked_by` on StudentAttendance. sender_type says which id-space
    `sender` is in — central User ids and tenant Staff ids are independent
    sequences that can (and did, in testing) collide, so `sender` alone is
    ambiguous; a teacher's sender id must be looked up against the Staff
    table specifically, not User, or the wrong name shows."""
    SENDER_TYPE_CHOICES = [('admin', 'Admin'), ('teacher', 'Teacher')]

    notice_date = models.DateField()
    class_id = models.IntegerField(null=True, blank=True)
    sec_id = models.IntegerField(null=True, blank=True)
    stu_id = models.IntegerField(null=True, blank=True, db_index=True)
    sender = models.IntegerField(null=True, blank=True)
    sender_type = models.CharField(max_length=10, choices=SENDER_TYPE_CHOICES, blank=True, default='')
    heading = models.CharField(max_length=255)
    message = models.TextField(blank=True)
    attachment = models.FileField(upload_to='student_notices/', null=True, blank=True)
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_notices'
        ordering = ['-notice_date', '-id']

    def __str__(self):
        return f'{self.heading} (class_id={self.class_id}) -> stu {self.stu_id}'


class StaffNotice(models.Model):
    """One row per (notice, targeted staff member) — same fan-out design as
    StudentNotice (see apps/academics for the full rationale). Posting to a
    department fans out into one row per active staff member in that
    department (or every active staff member, for "All Departments"). No
    department text is stored — department_display on the serializer
    resolves the target staff's current department live. Creation is
    admin-only (StaffNoticeListCreateView.get_permissions), so sender is
    always a central User id — no sender_type ambiguity like StudentNotice
    needs, since a teacher never posts one of these."""
    notice_date = models.DateField()
    heading = models.CharField(max_length=255)
    staff_id = models.IntegerField(null=True, blank=True, db_index=True)
    sender = models.IntegerField(null=True, blank=True)
    message = models.TextField(blank=True)
    attachment = models.FileField(upload_to='staff_notices/', null=True, blank=True)
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'staff_notices'
        ordering = ['-notice_date', '-id']

    def __str__(self):
        return f'{self.heading} -> staff {self.staff_id}'


# ── Homework ───────────────────────────────────────────────────────
# One Homework row per (date, class, section, subject). Assigned students are
# stored in HomeworkStudent (denormalized name/admission for display, real
# stu_id for the Student App's read path).

class Homework(models.Model):
    """No class_name/section_name/subject text — class_id/sec_id/
    subject_id are the real ClassMaster/SectionMaster/Subject ids, resolved
    server-side at creation time from whatever class/section/subject the
    caller (Admin Panel or Teacher App) sends in; display names are resolved
    live via class_display/section_display/subject_display on the
    serializer, same convention as StudentNotice/StaffNotice. subject_id
    references apps.timetable.Subject (the same Subject used by
    HomeworkSubjectsView's roster, resolved from the Timetable).
    sender/sender_type record who created it (central User id + 'admin', or
    Staff id + 'teacher' — both Admin Panel and Teacher App can create
    homework, unlike Staff Notice which is admin-only, so the type
    discriminator is needed here too)."""
    SENDER_TYPE_CHOICES = [('admin', 'Admin'), ('teacher', 'Teacher')]

    homework_date = models.DateField()
    class_id = models.IntegerField(null=True, blank=True)
    sec_id = models.IntegerField(null=True, blank=True)
    subject_id = models.IntegerField(null=True, blank=True)
    sender = models.IntegerField(null=True, blank=True)
    sender_type = models.CharField(max_length=10, choices=SENDER_TYPE_CHOICES, blank=True, default='')
    description = models.TextField(blank=True)
    file = models.FileField(upload_to='homework/', null=True, blank=True)
    link = models.CharField(max_length=500, blank=True)
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'homework'
        ordering = ['-homework_date', '-id']

    def __str__(self):
        return f'class_id={self.class_id} subject_id={self.subject_id} ({self.homework_date})'


class HomeworkStudent(models.Model):
    homework = models.ForeignKey(Homework, on_delete=models.CASCADE, related_name='assigned_students')
    stu_id = models.IntegerField(db_index=True)
    student_name = models.CharField(max_length=200, blank=True)
    admission_no = models.CharField(max_length=30, blank=True)

    class Meta:
        db_table = 'homework_students'
        ordering = ['id']

    def __str__(self):
        return f'{self.student_name} ({self.admission_no})'


# ── Study Material ─────────────────────────────────────────────────
# Class -> Subject (from timetable) -> Chapter -> StudyMaterial.
# class_name / subject stored denormalized (display names); a Chapter belongs
# to one (class, subject); a StudyMaterial belongs to one Chapter.

class Chapter(models.Model):
    class_name = models.CharField(max_length=50)
    subject = models.CharField(max_length=100)
    name = models.CharField(max_length=200)
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'chapters'
        ordering = ['class_name', 'subject', 'name']

    def __str__(self):
        return f'{self.class_name} / {self.subject} / {self.name}'


class StudyMaterial(models.Model):
    STATUS_CHOICES = [('draft', 'Draft'), ('published', 'Published')]

    chapter = models.ForeignKey(Chapter, on_delete=models.CASCADE, related_name='materials')
    class_name = models.CharField(max_length=50)
    subject = models.CharField(max_length=100)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    content = models.TextField(blank=True)          # rich-text HTML
    pdf = models.FileField(upload_to='study_material/pdf/', null=True, blank=True)
    image = models.ImageField(upload_to='study_material/img/', null=True, blank=True)
    video_link = models.CharField(max_length=500, blank=True)
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='draft')
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'study_materials'
        ordering = ['-created_at', '-id']

    def __str__(self):
        return f'{self.title} ({self.class_name}/{self.subject})'


# ── Newsfeed ────────────────────────────────────────────────────────
# Admin Panel: post to any number of class-sections at once. Teacher App:
# post to their own class-section only (same _teacher_scope_or_error
# restriction as Homework/Student Notice). No class/section text is stored
# on the post — NewsfeedTarget records which ClassSectionMaster ids were
# actually picked (display/edit only), and NewsfeedStudent fans out to the
# real stu_id roster at creation time, same convention as
# StudentNotice/HomeworkStudent — the Student App's read path is a plain
# filter(stu_id=me), never a class/section match.

class Newsfeed(models.Model):
    STATUS_CHOICES = [('draft', 'Draft'), ('published', 'Published')]
    SENDER_TYPE_CHOICES = [('admin', 'Admin'), ('teacher', 'Teacher')]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='published')
    # sender stores the posting user's id (central User id for an admin,
    # Staff id for a teacher) — same convention/ambiguity-guard as
    # StudentNotice/Homework: sender_type says which id-space `sender` is
    # in, since central User ids and tenant Staff ids can collide.
    sender = models.IntegerField(null=True, blank=True)
    sender_type = models.CharField(max_length=10, choices=SENDER_TYPE_CHOICES, blank=True, default='')
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'newsfeed_posts'
        ordering = ['-created_at', '-id']

    def __str__(self):
        return self.title


class NewsfeedTarget(models.Model):
    """Which class-section(s) a post was aimed at — for the Admin
    Panel/Teacher App's own display and for re-deriving the roster on edit.
    NOT used by the Student App's read path (see NewsfeedStudent). class_id
    = ClassMaster id; sec_id = SectionMaster id, or null for "whole class"
    (every section)."""
    newsfeed = models.ForeignKey(Newsfeed, on_delete=models.CASCADE, related_name='targets')
    class_id = models.IntegerField()
    sec_id = models.IntegerField(null=True, blank=True)

    class Meta:
        db_table = 'newsfeed_targets'
        ordering = ['id']


class NewsfeedStudent(models.Model):
    """One row per (post, targeted student) — the Student App's entire read
    path is `filter(stu_id=me)`, exactly like StudentNotice/HomeworkStudent."""
    newsfeed = models.ForeignKey(Newsfeed, on_delete=models.CASCADE, related_name='students')
    stu_id = models.IntegerField(db_index=True)

    class Meta:
        db_table = 'newsfeed_students'
        unique_together = ['newsfeed', 'stu_id']
        ordering = ['id']


class NewsfeedAttachment(models.Model):
    """Multiple files per post (images/videos/documents) — file_type is
    inferred server-side from the upload's content-type/extension at
    creation time (see NewsfeedListCreateView.create), not client-supplied,
    so the Student/Teacher App can't be tricked into rendering a document as
    an inline image player or vice versa."""
    FILE_TYPE_CHOICES = [('image', 'Image'), ('video', 'Video'), ('document', 'Document')]

    newsfeed = models.ForeignKey(Newsfeed, on_delete=models.CASCADE, related_name='attachments')
    file = models.FileField(upload_to='newsfeed/')
    file_type = models.CharField(max_length=10, choices=FILE_TYPE_CHOICES)
    original_name = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'newsfeed_attachments'
        ordering = ['id']

    def __str__(self):
        return self.original_name or self.file.name


class NewsfeedLike(models.Model):
    """A student liking a post — always a student (Teacher/Admin don't
    "like", they see the count/list of who did, per the requested Admin
    Panel feature). One like per (post, student)."""
    newsfeed = models.ForeignKey(Newsfeed, on_delete=models.CASCADE, related_name='likes')
    stu_id = models.IntegerField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'newsfeed_likes'
        unique_together = ['newsfeed', 'stu_id']


class NewsfeedComment(models.Model):
    """commenter_id is a bare id whose id-space depends on commenter_type —
    same ambiguity-guard convention as Newsfeed.sender/sender_type (stu_id
    for a student, Staff id for a teacher, central User id for an admin).
    `parent` supports a teacher/admin replying to a student's comment;
    `is_pinned` lets a teacher/admin pin a comment to the top (toggled via
    NewsfeedCommentPinView) — students can't pin."""
    COMMENTER_TYPE_CHOICES = [('student', 'Student'), ('teacher', 'Teacher'), ('admin', 'Admin')]

    newsfeed = models.ForeignKey(Newsfeed, on_delete=models.CASCADE, related_name='comments')
    commenter_type = models.CharField(max_length=10, choices=COMMENTER_TYPE_CHOICES)
    commenter_id = models.IntegerField()
    comment = models.TextField()
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='replies')
    is_pinned = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'newsfeed_comments'
        ordering = ['-is_pinned', 'created_at']

    def __str__(self):
        return f'{self.commenter_type}:{self.commenter_id} on newsfeed {self.newsfeed_id}'


# ── Event Calendar ──────────────────────────────────────────────────
# Admin Panel only creates/edits/deletes events (no Teacher App create UI —
# unlike Homework/Notices/Newsfeed, this wasn't asked for). Both Teacher App
# and Student App get a READ-ONLY calendar. An event can be aimed at
# students, teachers, or both (show_to_students/show_to_teachers). Student
# audience is narrowed via class/section targets (fan out to active
# students, same as Newsfeed) — if none are picked, it broadcasts to every
# active student. Teacher audience has no narrowing at all: it's always
# every active staff member (an earlier version supported individually
# hand-picking students/staff too; removed per explicit user request —
# "individual student ya individual teacher wala hatdo admin panel se").
# Same "blank/no-narrowing = everyone" convention as StaffNotice's
# blank-department broadcast either way.

class Event(models.Model):
    STATUS_CHOICES = [('draft', 'Draft'), ('published', 'Published')]
    SENDER_TYPE_CHOICES = [('admin', 'Admin'), ('teacher', 'Teacher')]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    start_date = models.DateField(db_index=True)
    end_date = models.DateField(db_index=True)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    color = models.CharField(max_length=20, default='#3b82f6')  # hex, for the calendar pill
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='published')
    show_to_students = models.BooleanField(default=True)
    show_to_teachers = models.BooleanField(default=False)
    # sender/sender_type: admin-only today (see note above), kept as a pair
    # anyway for consistency with every other id-only sender field in this
    # app and in case a Teacher App create UI is ever added later.
    sender = models.IntegerField(null=True, blank=True)
    sender_type = models.CharField(max_length=10, choices=SENDER_TYPE_CHOICES, blank=True, default='')
    session = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'events'
        ordering = ['start_date', 'start_time', '-id']

    def __str__(self):
        return f'{self.title} ({self.start_date} - {self.end_date})'


class EventTarget(models.Model):
    """Which class-section(s) were picked for the student audience — display/
    edit only (re-deriving the roster on edit), same role as NewsfeedTarget.
    Not used by either app's read path."""
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='targets')
    class_id = models.IntegerField()
    sec_id = models.IntegerField(null=True, blank=True)

    class Meta:
        db_table = 'event_targets'
        ordering = ['id']


class EventStudent(models.Model):
    """One row per (event, visible-to student) — class/section fan-out, or
    every active student if the audience was left unnarrowed. Student App's
    read path is a plain filter(stu_id=me), same convention as every other
    stu_id fan-out table in this app."""
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='students')
    stu_id = models.IntegerField(db_index=True)

    class Meta:
        db_table = 'event_students'
        unique_together = ['event', 'stu_id']
        ordering = ['id']


class EventStaff(models.Model):
    """One row per (event, visible-to staff member) — always every active
    staff member (no individual picker, no class/section concept for
    staff). Teacher App's read path is a plain filter(staff_id=me)."""
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='staff_members')
    staff_id = models.IntegerField(db_index=True)

    class Meta:
        db_table = 'event_staff'
        unique_together = ['event', 'staff_id']
        ordering = ['id']
