from rest_framework import serializers
from .models import (
    ExamType, StudentSubject, Marks, Remark, SignatureMaster, GradeScale,
    Grade, Test, CoScholasticSubject,
    DateSheet, StudentNotice, StaffNotice,
    Homework, HomeworkStudent,
    Chapter, StudyMaterial,
    Newsfeed, NewsfeedTarget, NewsfeedStudent, NewsfeedAttachment, NewsfeedLike, NewsfeedComment,
    Event, EventTarget,
)


def _resolve_sender_name(sender_id, sender_type):
    """Shared by every id-only sender/commenter field in this app —
    sender_type says which id-space to resolve against (central User vs
    tenant Staff), since the two id sequences can collide."""
    if not sender_id:
        return ''
    if sender_type == 'teacher':
        from apps.staff.models import Staff
        staff = Staff.objects.filter(id=sender_id).first()
        return staff.full_name if staff else ''
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.using('default').filter(id=sender_id).first()
    return user.full_name if user else ''


class ExamTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExamType
        fields = '__all__'


# NOTE: SubjectAllocationSerializer temporarily disabled - needs redesign
# class SubjectAllocationSerializer(serializers.ModelSerializer):
#     subject_name = serializers.CharField(source='subject.name', read_only=True)
#     teacher_name = serializers.CharField(source='teacher.full_name', read_only=True)
#     class_name = serializers.CharField(source='class_ref.name', read_only=True)
#     section_name = serializers.CharField(source='section.name', read_only=True)
#
#     class Meta:
#         model = SubjectAllocation
#         fields = '__all__'


class StudentSubjectSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)

    class Meta:
        model = StudentSubject
        fields = '__all__'


class MarksSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.student_name', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    exam_type_name = serializers.CharField(source='exam_type.name', read_only=True)
    max_marks = serializers.DecimalField(source='exam_type.max_marks', max_digits=5, decimal_places=2, read_only=True)

    class Meta:
        model = Marks
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class RemarkSerializer(serializers.ModelSerializer):
    class_name = serializers.CharField(source='class_id.class_name', read_only=True)
    # Read as a list of ints (parsed from the comma-separated sec_ids
    # column, real SectionMaster ids) for the frontend's convenience; writes
    # are handled in the view since the underlying model field is a plain
    # CharField, not a relation.
    section_ids = serializers.SerializerMethodField()
    sections = serializers.SerializerMethodField()

    class Meta:
        model = Remark
        fields = [
            'id', 'text', 'class_id', 'class_name', 'sections', 'section_ids',
            'is_active', 'display_order', 'session',
        ]
        read_only_fields = ['id', 'session']

    def get_section_ids(self, obj):
        return obj.section_id_list()

    def get_sections(self, obj):
        from apps.students.models import SectionMaster
        secs = SectionMaster.objects.filter(id__in=obj.section_id_list())
        return [{'id': s.id, 'section_name': s.section} for s in secs]


def class_teacher_for(class_id, section_id):
    """The Staff member assigned as class teacher for a class+section, or
    None. Resolved live (not stored) so a reassignment is reflected
    immediately wherever it's used. `section_id` here must be a
    **SectionMaster** id (matches Staff.sec_id) — callers holding a
    ClassSectionMaster id must translate first."""
    from apps.staff.models import Staff
    if not (class_id and section_id):
        return None
    return (
        Staff.objects
        .filter(class_id_id=class_id, sec_id_id=section_id, status='active')
        .order_by('id')
        .first()
    )


class SignatureMasterSerializer(serializers.ModelSerializer):
    class_name = serializers.CharField(source='class_id.class_name', read_only=True)
    section_name = serializers.CharField(source='sec_id.section', read_only=True)
    person_name = serializers.SerializerMethodField()
    # Frontend still sends a ClassSectionMaster id under the old key name
    # 'section' (its dropdown is built from class-scoped ClassSectionMaster
    # rows) — accept it write-only and translate to the real SectionMaster
    # id in validate(), rather than trusting DRF's default
    # PrimaryKeyRelatedField auto-validation on `sec_id` (which would
    # wrongly accept ANY id that also happens to exist in SectionMaster,
    # silently attaching the wrong section).
    section = serializers.IntegerField(write_only=True, required=False, allow_null=True)

    class Meta:
        model = SignatureMaster
        fields = [
            'id', 'designation', 'class_id', 'class_name', 'sec_id', 'section', 'section_name',
            'person_name', 'original_image', 'processed_image', 'is_active', 'session',
        ]
        read_only_fields = ['id', 'session', 'sec_id']

    def validate(self, attrs):
        raw_section = attrs.pop('section', None)
        if raw_section is not None:
            from apps.students.models import ClassSectionMaster
            cs = ClassSectionMaster.objects.filter(id=raw_section).first()
            attrs['sec_id'] = cs.section_master if cs else None
        return attrs

    def get_person_name(self, obj):
        if obj.designation != 'class_teacher':
            return None
        staff = class_teacher_for(obj.class_id_id, obj.sec_id_id)
        return staff.full_name if staff else None


class GradeScaleSerializer(serializers.ModelSerializer):
    class Meta:
        model = GradeScale
        fields = '__all__'


class GradeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Grade
        fields = '__all__'
        read_only_fields = ['id', 'session']

    def validate(self, data):
        grade_type = data.get('grade_type', getattr(self.instance, 'grade_type', 'marks_based'))
        min_marks = data.get('min_marks', getattr(self.instance, 'min_marks', None))
        max_marks = data.get('max_marks', getattr(self.instance, 'max_marks', None))

        if grade_type == 'marks_based':
            if min_marks is None or max_marks is None:
                raise serializers.ValidationError('Marks Based grades require both min and max marks.')
            if min_marks > max_marks:
                raise serializers.ValidationError('Min marks cannot be greater than max marks.')
        else:  # direct grade — marks must be null
            data['min_marks'] = None
            data['max_marks'] = None
        return data


class TestSerializer(serializers.ModelSerializer):
    class Meta:
        model = Test
        fields = '__all__'
        read_only_fields = ['id', 'session']


class CoScholasticSubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = CoScholasticSubject
        fields = '__all__'
        read_only_fields = ['id', 'session']


class DateSheetSerializer(serializers.ModelSerializer):
    class Meta:
        model = DateSheet
        fields = '__all__'
        read_only_fields = ['id', 'session', 'created_at', 'updated_at']


class StudentNoticeSerializer(serializers.ModelSerializer):
    attachment_url = serializers.SerializerMethodField()
    # class_id/section_id are the only stored class/section reference (no
    # denormalized name text) — these resolve the display names live for
    # the Admin Panel / Teacher App list & edit views.
    class_display = serializers.SerializerMethodField()
    section_display = serializers.SerializerMethodField()
    # sender is stored as a bare id (central User id for an admin post,
    # Staff id for a teacher post — see StudentNoticeListCreateView.create)
    # — resolved to a display name here, live, same as class/section above.
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = StudentNotice
        fields = '__all__'
        # sender/session/class_id/section_id/stu_id are all derived
        # server-side (see StudentNoticeListCreateView.create) — never
        # client-writable.
        read_only_fields = [
            'id', 'sender', 'sender_type', 'session', 'class_id', 'sec_id', 'stu_id',
            'created_at', 'updated_at',
        ]

    def get_attachment_url(self, obj):
        if not obj.attachment:
            return None
        request = self.context.get('request')
        url = obj.attachment.url
        return request.build_absolute_uri(url) if request else url

    def get_class_display(self, obj):
        from apps.students.models import ClassMaster
        c = ClassMaster.objects.filter(id=obj.class_id).first()
        return c.class_name if c else ''

    def get_section_display(self, obj):
        if not obj.sec_id:
            return ''
        from apps.students.models import SectionMaster
        s = SectionMaster.objects.filter(id=obj.sec_id).first()
        return s.section if s else ''

    def get_sender_name(self, obj):
        if not obj.sender:
            return ''
        # sender_type disambiguates which id-space `sender` is in — central
        # User ids and tenant Staff ids are independent sequences that can
        # (and did, in testing) collide, so this can't be guessed.
        if obj.sender_type == 'teacher':
            from apps.staff.models import Staff
            staff = Staff.objects.filter(id=obj.sender).first()
            return staff.full_name if staff else ''
        from django.contrib.auth import get_user_model
        User = get_user_model()
        user = User.objects.using('default').filter(id=obj.sender).first()
        return user.full_name if user else ''


class StaffNoticeSerializer(serializers.ModelSerializer):
    attachment_url = serializers.SerializerMethodField()
    # No department text is stored — resolved live from the targeted
    # staff member's current department, same live-resolve convention as
    # StudentNotice's class_display/section_display.
    department_display = serializers.SerializerMethodField()
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = StaffNotice
        fields = '__all__'
        read_only_fields = ['id', 'staff_id', 'sender', 'session', 'created_at', 'updated_at']

    def get_attachment_url(self, obj):
        if not obj.attachment:
            return None
        request = self.context.get('request')
        url = obj.attachment.url
        return request.build_absolute_uri(url) if request else url

    def get_department_display(self, obj):
        if not obj.staff_id:
            return ''
        from apps.staff.models import Staff
        staff = Staff.objects.filter(id=obj.staff_id).select_related('department').first()
        return staff.department.name if (staff and staff.department_id) else ''

    def get_sender_name(self, obj):
        if not obj.sender:
            return ''
        # StaffNotice is admin-only to create (get_permissions POST ->
        # IsSchoolAdmin) — sender is always a central User id, no
        # sender_type ambiguity needed like StudentNotice has.
        from django.contrib.auth import get_user_model
        User = get_user_model()
        user = User.objects.using('default').filter(id=obj.sender).first()
        return user.full_name if user else ''


class HomeworkStudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = HomeworkStudent
        fields = ['id', 'stu_id', 'student_name', 'admission_no']


class HomeworkSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    assigned_count = serializers.SerializerMethodField()
    assigned_students = HomeworkStudentSerializer(many=True, read_only=True)
    # No class_name/section_name/subject text stored — resolved live from
    # class_id/section_id/subject_id, same convention as StudentNotice/
    # StaffNotice.
    class_display = serializers.SerializerMethodField()
    section_display = serializers.SerializerMethodField()
    subject_display = serializers.SerializerMethodField()
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = Homework
        fields = '__all__'
        read_only_fields = [
            'id', 'class_id', 'sec_id', 'subject_id', 'sender', 'sender_type', 'session',
            'created_at', 'updated_at',
        ]

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get('request')
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url

    def get_assigned_count(self, obj):
        return obj.assigned_students.count()

    def get_class_display(self, obj):
        from apps.students.models import ClassMaster
        c = ClassMaster.objects.filter(id=obj.class_id).first()
        return c.class_name if c else ''

    def get_section_display(self, obj):
        if not obj.sec_id:
            return ''
        from apps.students.models import SectionMaster
        s = SectionMaster.objects.filter(id=obj.sec_id).first()
        return s.section if s else ''

    def get_subject_display(self, obj):
        if not obj.subject_id:
            return ''
        from apps.timetable.models import Subject
        s = Subject.objects.filter(id=obj.subject_id).first()
        return s.name if s else ''

    def get_sender_name(self, obj):
        if not obj.sender:
            return ''
        if obj.sender_type == 'teacher':
            from apps.staff.models import Staff
            staff = Staff.objects.filter(id=obj.sender).first()
            return staff.full_name if staff else ''
        from django.contrib.auth import get_user_model
        User = get_user_model()
        user = User.objects.using('default').filter(id=obj.sender).first()
        return user.full_name if user else ''


class MyHomeworkSerializer(serializers.ModelSerializer):
    """Student App: flattens the related Homework's content onto each
    HomeworkStudent row — the student never needs to know about the
    two-table split, just their own list of assigned homework."""
    homework_date = serializers.DateField(source='homework.homework_date', read_only=True)
    subject = serializers.SerializerMethodField()
    description = serializers.CharField(source='homework.description', read_only=True)
    link = serializers.CharField(source='homework.link', read_only=True)
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = HomeworkStudent
        fields = ['id', 'homework_date', 'subject', 'description', 'link', 'file_url']

    def get_subject(self, obj):
        if not obj.homework.subject_id:
            return ''
        from apps.timetable.models import Subject
        s = Subject.objects.filter(id=obj.homework.subject_id).first()
        return s.name if s else ''

    def get_file_url(self, obj):
        if not obj.homework.file:
            return None
        request = self.context.get('request')
        url = obj.homework.file.url
        return request.build_absolute_uri(url) if request else url


class ChapterSerializer(serializers.ModelSerializer):
    material_count = serializers.SerializerMethodField()

    class Meta:
        model = Chapter
        fields = '__all__'
        read_only_fields = ['id', 'session', 'created_at', 'updated_at']

    def get_material_count(self, obj):
        return obj.materials.count()

    def validate(self, data):
        # Chapter unique per (class, subject, name).
        class_name = data.get('class_name', getattr(self.instance, 'class_name', ''))
        subject = data.get('subject', getattr(self.instance, 'subject', ''))
        name = data.get('name', getattr(self.instance, 'name', ''))
        qs = Chapter.objects.filter(class_name=class_name, subject=subject, name__iexact=name)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('This chapter already exists for the class & subject.')
        return data


class StudyMaterialSerializer(serializers.ModelSerializer):
    chapter_name = serializers.CharField(source='chapter.name', read_only=True)
    pdf_url = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = StudyMaterial
        fields = '__all__'
        read_only_fields = ['id', 'class_name', 'subject', 'session', 'created_at', 'updated_at']

    def _abs(self, f):
        if not f:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(f.url) if request else f.url

    def get_pdf_url(self, obj):
        return self._abs(obj.pdf)

    def get_image_url(self, obj):
        return self._abs(obj.image)


# ── Newsfeed ────────────────────────────────────────────────────────

class NewsfeedAttachmentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = NewsfeedAttachment
        fields = ['id', 'file_url', 'file_type', 'original_name']

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get('request')
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url


class NewsfeedTargetSerializer(serializers.ModelSerializer):
    class_display = serializers.SerializerMethodField()
    section_display = serializers.SerializerMethodField()

    class Meta:
        model = NewsfeedTarget
        fields = ['id', 'class_id', 'sec_id', 'class_display', 'section_display']

    def get_class_display(self, obj):
        from apps.students.models import ClassMaster
        c = ClassMaster.objects.filter(id=obj.class_id).first()
        return c.class_name if c else ''

    def get_section_display(self, obj):
        if not obj.sec_id:
            return 'All Sections'
        from apps.students.models import SectionMaster
        s = SectionMaster.objects.filter(id=obj.sec_id).first()
        return s.section if s else ''


class NewsfeedCommentSerializer(serializers.ModelSerializer):
    """Recursive one level deep — a reply to a reply still just attaches to
    the same top-level comment's `replies`, matching how the Admin Panel/
    Teacher App/Student App all render threads (flat "post -> replies",
    not infinitely nested)."""
    commenter_name = serializers.SerializerMethodField()
    replies = serializers.SerializerMethodField()

    class Meta:
        model = NewsfeedComment
        fields = [
            'id', 'newsfeed', 'commenter_type', 'commenter_id', 'commenter_name',
            'comment', 'parent', 'is_pinned', 'created_at', 'replies',
        ]
        read_only_fields = ['id', 'commenter_type', 'commenter_id', 'is_pinned', 'created_at']

    def get_commenter_name(self, obj):
        if obj.commenter_type == 'student':
            from apps.students.models import Student
            s = Student.objects.filter(id=obj.commenter_id).first()
            return s.student_name if s else ''
        return _resolve_sender_name(obj.commenter_id, 'teacher' if obj.commenter_type == 'teacher' else 'admin')

    def get_replies(self, obj):
        # Only ever called on top-level comments (the view only serializes
        # parent__isnull=True rows at the top level) — avoids re-fetching
        # replies-of-replies infinitely.
        if obj.parent_id is not None:
            return []
        return NewsfeedCommentSerializer(obj.replies.all().order_by('created_at'), many=True, context=self.context).data


class NewsfeedSerializer(serializers.ModelSerializer):
    """Admin Panel / Teacher App list & detail view."""
    targets = NewsfeedTargetSerializer(many=True, read_only=True)
    attachments = NewsfeedAttachmentSerializer(many=True, read_only=True)
    sender_name = serializers.SerializerMethodField()
    assigned_count = serializers.SerializerMethodField()
    like_count = serializers.SerializerMethodField()
    comment_count = serializers.SerializerMethodField()

    class Meta:
        model = Newsfeed
        fields = '__all__'
        read_only_fields = ['id', 'sender', 'sender_type', 'session', 'created_at', 'updated_at']

    def get_sender_name(self, obj):
        return _resolve_sender_name(obj.sender, obj.sender_type)

    def get_assigned_count(self, obj):
        return obj.students.count()

    def get_like_count(self, obj):
        return obj.likes.count()

    def get_comment_count(self, obj):
        return obj.comments.count()


class MyNewsfeedSerializer(serializers.ModelSerializer):
    """Student App: view-only feed for the logged-in student, filtered via
    NewsfeedStudent.stu_id (see MyNewsfeedView) — same
    filter(stu_id=me)-only convention as MyHomeworkSerializer/
    StudentNoticeViewOnlyView, no class/section matching involved."""
    attachments = NewsfeedAttachmentSerializer(many=True, read_only=True)
    sender_name = serializers.SerializerMethodField()
    like_count = serializers.SerializerMethodField()
    comment_count = serializers.SerializerMethodField()
    is_liked_by_me = serializers.SerializerMethodField()

    class Meta:
        model = Newsfeed
        fields = [
            'id', 'title', 'description', 'attachments', 'sender_name',
            'created_at', 'like_count', 'comment_count', 'is_liked_by_me',
        ]

    def get_sender_name(self, obj):
        return _resolve_sender_name(obj.sender, obj.sender_type)

    def get_like_count(self, obj):
        return obj.likes.count()

    def get_comment_count(self, obj):
        return obj.comments.count()

    def get_is_liked_by_me(self, obj):
        stu_id = self.context.get('stu_id')
        return bool(stu_id) and obj.likes.filter(stu_id=stu_id).exists()


class NewsfeedLikeSerializer(serializers.Serializer):
    """Admin Panel: who liked a post — plain list of {stu_id, student_name,
    admission_no, liked_at}, not a ModelSerializer since the student's own
    display fields live on a different (mirrored) table, not NewsfeedLike
    itself."""
    stu_id = serializers.IntegerField()
    student_name = serializers.CharField()
    admission_no = serializers.CharField()
    liked_at = serializers.DateTimeField()


# ── Event Calendar ──────────────────────────────────────────────────

class EventTargetSerializer(serializers.ModelSerializer):
    class_display = serializers.SerializerMethodField()
    section_display = serializers.SerializerMethodField()

    class Meta:
        model = EventTarget
        fields = ['id', 'class_id', 'sec_id', 'class_display', 'section_display']

    def get_class_display(self, obj):
        from apps.students.models import ClassMaster
        c = ClassMaster.objects.filter(id=obj.class_id).first()
        return c.class_name if c else ''

    def get_section_display(self, obj):
        if not obj.sec_id:
            return 'All Sections'
        from apps.students.models import SectionMaster
        s = SectionMaster.objects.filter(id=obj.sec_id).first()
        return s.section if s else ''


class EventSerializer(serializers.ModelSerializer):
    """Admin Panel: list/detail for the calendar's create/edit modal.

    The class/section TARGETS picked at creation are read-only afterward —
    same "targeting is immutable after create" convention as Homework/
    StudentNotice (class_id/section_id/stu_id are read_only there too).
    This isn't just convention-matching: EventStudent is a fan-out of the
    class/section roster (or broadcast-all), so which rows came from which
    target isn't distinguishable after the fact — there'd be nothing
    correct to pre-fill an edit picker with anyway.

    show_to_students/show_to_teachers ARE writable (per explicit user
    request) — toggling either one on update re-derives or clears its
    audience fan-out; see EventDetailView.perform_update for the actual
    side-effecting logic (this serializer only validates/persists the
    plain field)."""
    targets = EventTargetSerializer(many=True, read_only=True)
    sender_name = serializers.SerializerMethodField()
    student_count = serializers.SerializerMethodField()
    staff_count = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = '__all__'
        read_only_fields = ['id', 'sender', 'sender_type', 'session', 'created_at', 'updated_at']

    def get_sender_name(self, obj):
        return _resolve_sender_name(obj.sender, obj.sender_type)

    def get_student_count(self, obj):
        return obj.students.count()

    def get_staff_count(self, obj):
        return obj.staff_members.count()


class EventCalendarSerializer(serializers.ModelSerializer):
    """Teacher App / Student App: the read-only calendar feed — just enough
    to render a pill on the right date and a detail popup, no audience
    machinery exposed."""
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            'id', 'title', 'description', 'start_date', 'end_date',
            'start_time', 'end_time', 'color', 'sender_name',
        ]

    def get_sender_name(self, obj):
        return _resolve_sender_name(obj.sender, obj.sender_type)
