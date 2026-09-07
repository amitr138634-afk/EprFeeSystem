from django.db import models


class ClassMaster(models.Model):
    # id auto-increment by default
    class_name = models.CharField(max_length=50, verbose_name='Class')
    display_order = models.IntegerField(default=0, help_text='Controls list/dropdown sort order (ascending) — not alphabetical.')
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'class_master'
        ordering = ['display_order', 'class_name']

    def __str__(self):
        return self.class_name


class SectionMaster(models.Model):
    """Independent Section Master - just section name and status"""
    # id auto-increment by default
    section = models.CharField(max_length=50, verbose_name='Section Name', unique=True)
    display_order = models.IntegerField(default=0, help_text='Controls list/dropdown sort order (ascending) — not alphabetical.')
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'sec_master'
        ordering = ['display_order', 'section']

    def __str__(self):
        return self.section


class ClassSectionMaster(models.Model):
    """Pure mapping: which generic SectionMaster sections exist for which
    class. Names are never stored here directly — resolve them via
    class_master.class_name and section_master.section."""
    # id auto-increment by default
    class_master = models.ForeignKey(ClassMaster, on_delete=models.CASCADE, related_name='sections')
    section_master = models.ForeignKey(SectionMaster, on_delete=models.CASCADE, related_name='class_sections')
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'class_section_master'
        ordering = ['class_master', 'section_master']
        unique_together = ['class_master', 'section_master']  # Prevent duplicates (session-independent)

    def __str__(self):
        return f'{self.class_master.class_name} - {self.section_master.section}'

    @property
    def section_name(self):
        """Back-compat accessor — existing code/serializers read
        `.section_name` as a plain attribute; this resolves it via the FK
        instead of a duplicated text column."""
        return self.section_master.section



class Student(models.Model):
    """Student master table for fee-backend"""
    GENDER_CHOICES = [
        ('M', 'Male'),
        ('F', 'Female'),
        ('O', 'Other'),
    ]
    
    TYPE_CHOICES = [
        ('new', 'New'),
        ('old', 'Old'),
    ]
    
    admission_no = models.CharField(max_length=20, unique=True)
    roll_no = models.CharField(max_length=20, blank=True)
    photo = models.ImageField(upload_to='student_photos/', null=True, blank=True)
    student_name = models.CharField(max_length=200)
    father_name = models.CharField(max_length=200)
    mother_name = models.CharField(max_length=200)
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=1, choices=GENDER_CHOICES)
    father_mobile = models.CharField(max_length=15)
    mother_mobile = models.CharField(max_length=15, blank=True)
    father_email = models.EmailField(blank=True)
    mother_email = models.EmailField(blank=True)
    # Real FKs (not free-text like house/blood_group below) — class_name/section
    # used to be a CharField that duck-typed as "either a ClassMaster/SectionMaster
    # id-as-string, or legacy display text" depending on which code path wrote it;
    # see git history / resolve_student_class_section for the old shim this replaced.
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='students')
    sec_id = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='students')
    type = models.CharField(max_length=10, choices=TYPE_CHOICES, default='new')  # New/Old student
    session = models.CharField(max_length=20)
    admission_date = models.DateField()
    # `status` (active/inactive/tc_issued) was removed — is_shown/tc_issue below
    # now fully cover it: is_shown='NO' means "hide from active rosters" (covers
    # both the old 'inactive' and 'tc_issued' states), tc_issue='YES' means a
    # Transfer Certificate has actually been generated for this student.
    house = models.ForeignKey('masters.HouseMaster', on_delete=models.PROTECT, related_name='students', null=True, blank=True)
    blood_group = models.ForeignKey('masters.BloodGroupMaster', on_delete=models.PROTECT, related_name='students', null=True, blank=True)
    group = models.CharField(max_length=50, blank=True)  # Academic group/stream (e.g. Science) — free text, optional
    branch = models.CharField(max_length=50, blank=True)  # School branch/campus — free text, optional
    shift = models.CharField(max_length=50, blank=True)  # Morning/Evening etc. — free text, optional
    tc_issue = models.CharField(max_length=5, blank=True, default='NO')  # 'YES' once a Transfer Certificate has been generated
    is_shown = models.CharField(max_length=5, blank=True, default='YES')  # flipped to 'NO' once TC issued (or student deactivated) — hide from active rosters
    # Portal login credentials — generated on demand from the student profile
    # ("Generate Username/Password" button), not set at admission. Stored
    # plain (not hashed): staff need to read the password back to hand it to
    # the student/parent, same as a printed ID-card PIN.
    username = models.CharField(max_length=20, blank=True, null=True, unique=True)
    password = models.CharField(max_length=20, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'students'
        ordering = ['-admission_date']

    def __str__(self):
        return f'{self.student_name} ({self.admission_no})'


class SessionMaster(models.Model):
    """Academic session master - simplified version"""
    session_year = models.CharField(max_length=20, unique=True)  # '2024-2025'
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'session_master'
        ordering = ['-session_year']

    def __str__(self):
        return self.session_year


class HouseMaster(models.Model):
    """School house (sports day / inter-house competitions etc.)"""
    house_name = models.CharField(max_length=50, verbose_name='House Name', unique=True)
    color = models.CharField(max_length=30, blank=True, help_text='e.g. Red, #FF0000')
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'house_master'
        ordering = ['house_name']

    def __str__(self):
        return self.house_name


class BloodGroupMaster(models.Model):
    """Blood group options (A+, B+, O-, etc.) for student records"""
    name = models.CharField(max_length=10, verbose_name='Blood Group', unique=True)
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'blood_group_master'
        ordering = ['name']

    def __str__(self):
        return self.name


class SchoolMaster(models.Model):
    """Single-record school info (name, address, board, logo, etc.) — used
    on receipts, ID cards, report cards. Singleton: always accessed/created
    as id=1, never listed."""
    school_name = models.CharField(max_length=200, blank=True)
    address = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    pincode = models.CharField(max_length=10, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    website = models.CharField(max_length=200, blank=True)
    affiliation_board = models.CharField(max_length=100, blank=True)
    registration_no = models.CharField(max_length=100, blank=True)
    established_year = models.CharField(max_length=4, blank=True)
    principal_name = models.CharField(max_length=200, blank=True)
    logo = models.ImageField(upload_to='school_logo/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'school_master'

    def __str__(self):
        return self.school_name or 'School Info'


class CategoryMaster(models.Model):
    """Admission/reservation category (General, OBC, SC, ST, EWS, etc.)"""
    category_name = models.CharField(max_length=50, verbose_name='Category Name', unique=True)
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'category_master'
        ordering = ['category_name']

    def __str__(self):
        return self.category_name


class ReligionMaster(models.Model):
    """Religion options for student records"""
    religion_name = models.CharField(max_length=50, verbose_name='Religion Name', unique=True)
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'religion_master'
        ordering = ['religion_name']

    def __str__(self):
        return self.religion_name


class CasteMaster(models.Model):
    """Caste options for student records"""
    caste_name = models.CharField(max_length=50, verbose_name='Caste Name', unique=True)
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'caste_master'
        ordering = ['caste_name']

    def __str__(self):
        return self.caste_name


class AttendanceMaster(models.Model):
    """Attendance status options (Present, Absent, Leave, etc.) — feeds the
    attendance status dropdown on Transport Attendance (and any future
    attendance register)."""
    status_name = models.CharField(max_length=30, verbose_name='Status Name', unique=True)
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'attendance_master'
        ordering = ['status_name']

    def __str__(self):
        return self.status_name


class CertificateMaster(models.Model):
    """Certificate types (Birth Certificate, Transfer Certificate, Caste
    Certificate, etc.) — defines exactly which certificate upload slots
    appear on a student's profile."""
    certificate_name = models.CharField(max_length=100, verbose_name='Certificate Name', unique=True)
    status = models.BooleanField(default=True, help_text='1=Active, 0=Inactive')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'certificate_master'
        ordering = ['certificate_name']

    def __str__(self):
        return self.certificate_name


class StudentCertificate(models.Model):
    """A student's uploaded file for one CertificateMaster type. One row per
    (student, certificate type) — re-uploading replaces the existing file."""
    stu_id = models.IntegerField()  # References students.id
    certificate_id = models.IntegerField()  # References CertificateMaster.id
    certificate_name = models.CharField(max_length=100, blank=True)  # denormalized for display
    file = models.FileField(upload_to='student_certificates/')
    uploaded_by = models.IntegerField(null=True, blank=True)
    uploaded_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_certificates'
        unique_together = ['stu_id', 'certificate_id']

    def __str__(self):
        return f'Student {self.stu_id} - {self.certificate_name}'


class TransferCertificate(models.Model):
    """CBSE-format Transfer Certificate — one row per student (re-generatable
    and editable, not a frozen document). Fields mirror the 23-point CBSE TC
    format exactly (Sl. No. / Admission No. header + 23 numbered items)."""
    stu_id = models.IntegerField(unique=True)  # References students.id

    sl_no = models.CharField(max_length=20, blank=True)
    admission_no = models.CharField(max_length=20, blank=True)  # snapshot at generation time

    student_name = models.CharField(max_length=200, blank=True)
    father_guardian_name = models.CharField(max_length=200, blank=True)
    mother_name = models.CharField(max_length=200, blank=True)
    nationality = models.CharField(max_length=100, blank=True, default='Indian')
    sc_st = models.CharField(max_length=100, blank=True, default='NA')
    first_admission_date = models.DateField(null=True, blank=True)
    first_admission_class = models.CharField(max_length=50, blank=True)  # class name only, e.g. "VI"
    dob_date = models.DateField(null=True, blank=True)
    last_class_studied = models.CharField(max_length=50, blank=True)  # class name only
    last_section_studied = models.CharField(max_length=20, blank=True)
    last_exam_result = models.CharField(max_length=300, blank=True)
    failed_details = models.CharField(max_length=200, blank=True, default='NA')
    subjects_studied = models.TextField(blank=True)
    qualified_promotion_to = models.CharField(max_length=50, blank=True)  # class name only
    dues_paid_upto = models.CharField(max_length=100, blank=True)
    fee_concession = models.CharField(max_length=200, blank=True, default='NO')
    total_working_days = models.CharField(max_length=20, blank=True)
    working_days_present = models.CharField(max_length=20, blank=True)
    ncc_scout_guide = models.CharField(max_length=200, blank=True, default='NA')
    games_activities = models.TextField(blank=True, default='NA')
    general_conduct = models.CharField(max_length=100, blank=True, default='GOOD')
    application_date = models.DateField(null=True, blank=True)
    issue_date = models.DateField(null=True, blank=True)
    reason_for_leaving = models.CharField(max_length=300, blank=True)
    remarks = models.TextField(blank=True)

    generated_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'transfer_certificates'

    def __str__(self):
        return f'TC - {self.student_name} ({self.admission_no})'


class CharacterCertificate(models.Model):
    """Character Certificate — same generate/edit/view flow as
    TransferCertificate (student search prefills it, re-generatable), but
    fully independent: its own table, and generating one never touches the
    Student record (no status/tc_issue flip, unlike a Transfer Certificate)."""
    stu_id = models.IntegerField(unique=True)

    name = models.CharField(max_length=200, blank=True)
    father_name = models.CharField(max_length=200, blank=True)
    mother_name = models.CharField(max_length=200, blank=True)
    village = models.CharField(max_length=200, blank=True)
    post_office = models.CharField(max_length=200, blank=True)
    police_station = models.CharField(max_length=200, blank=True)
    district = models.CharField(max_length=200, blank=True)
    known_since_years = models.CharField(max_length=20, blank=True)
    citizenship = models.CharField(max_length=100, blank=True, default='India')
    gender = models.CharField(max_length=1, blank=True, default='M')  # M/F — drives he/she wording
    issue_date = models.DateField(null=True, blank=True)
    remarks = models.TextField(blank=True)

    generated_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'character_certificate'

    def __str__(self):
        return f'Character Certificate - {self.name}'


class BonafideCertificate(models.Model):
    """Bonafide Certificate — same generate/edit/view flow as
    TransferCertificate, own table, never touches the Student record."""
    stu_id = models.IntegerField(unique=True)

    name = models.CharField(max_length=200, blank=True)
    guardian_name = models.CharField(max_length=200, blank=True)
    gender = models.CharField(max_length=1, blank=True, default='M')
    roll_no = models.CharField(max_length=50, blank=True)
    class_course = models.CharField(max_length=100, blank=True)
    academic_year = models.CharField(max_length=20, blank=True)
    purpose = models.CharField(max_length=300, blank=True)
    issue_date = models.DateField(null=True, blank=True)
    remarks = models.TextField(blank=True)

    generated_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'bonafide_certificate'

    def __str__(self):
        return f'Bonafide Certificate - {self.name}'


class SiblingGroup(models.Model):
    """A group of students who are siblings — auto-detected (matching
    father's + mother's name) or created manually regardless of parent
    names. group_code is a stable human-readable identifier."""
    group_code = models.CharField(max_length=20, unique=True, editable=False)  # auto: SIB-000001
    created_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'sibling_groups'
        ordering = ['-updated_at']

    def save(self, *args, **kwargs):
        if not self.group_code:
            last = SiblingGroup.objects.order_by('-id').first()
            next_id = (last.id + 1) if last else 1
            self.group_code = f'SIB-{next_id:06d}'
        super().save(*args, **kwargs)

    def __str__(self):
        return self.group_code


class SiblingMember(models.Model):
    """One student's membership in a sibling group. stu_id is unique across
    ALL groups — a student can belong to at most one sibling group."""
    group = models.ForeignKey(SiblingGroup, on_delete=models.CASCADE, related_name='members')
    stu_id = models.IntegerField(unique=True)
    added_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'sibling_members'

    def __str__(self):
        return f'{self.group.group_code} - student {self.stu_id}'


 