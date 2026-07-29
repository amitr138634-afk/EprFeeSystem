from rest_framework import serializers
from .models import (
    ExamType, StudentSubject, Marks, Remark, SignatureMaster, GradeScale,
    Grade, Test, CoScholasticSubject,
    DateSheet, StudentNotice, StaffNotice,
    Homework, HomeworkStudent,
    Chapter, StudyMaterial,
)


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
    class_name = serializers.CharField(source='class_ref.class_name', read_only=True)
    # Read as a list of ints (parsed from the comma-separated section_ids
    # column) for the frontend's convenience; writes are handled in the view
    # since the underlying model field is a plain CharField, not a relation.
    section_ids = serializers.SerializerMethodField()
    sections = serializers.SerializerMethodField()

    class Meta:
        model = Remark
        fields = [
            'id', 'text', 'class_ref', 'class_name', 'sections', 'section_ids',
            'is_active', 'display_order', 'session',
        ]
        read_only_fields = ['id', 'session']

    def get_section_ids(self, obj):
        return obj.section_id_list()

    def get_sections(self, obj):
        from apps.students.models import ClassSectionMaster
        secs = ClassSectionMaster.objects.filter(id__in=obj.section_id_list()).select_related('section_master')
        return [{'id': s.id, 'section_name': s.section_name} for s in secs]


def class_teacher_for(class_id, section_id):
    """The Staff member assigned as class teacher for a class+section, or
    None. Resolved live (not stored) so a reassignment is reflected
    immediately wherever it's used."""
    from apps.staff.models import Staff
    if not (class_id and section_id):
        return None
    return (
        Staff.objects
        .filter(class_assigned_id=class_id, section_assigned_id=section_id, status='active')
        .order_by('id')
        .first()
    )


class SignatureMasterSerializer(serializers.ModelSerializer):
    class_name = serializers.CharField(source='class_ref.class_name', read_only=True)
    section_name = serializers.CharField(source='section.section_name', read_only=True)
    person_name = serializers.SerializerMethodField()

    class Meta:
        model = SignatureMaster
        fields = [
            'id', 'designation', 'class_ref', 'class_name', 'section', 'section_name',
            'person_name', 'original_image', 'processed_image', 'is_active', 'session',
        ]
        read_only_fields = ['id', 'session']

    def get_person_name(self, obj):
        if obj.designation != 'class_teacher':
            return None
        staff = class_teacher_for(obj.class_ref_id, obj.section_id)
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

    class Meta:
        model = StudentNotice
        fields = '__all__'
        # sender is auto-filled from the logged-in user on the server.
        read_only_fields = ['id', 'sender', 'session', 'created_at', 'updated_at']

    def get_attachment_url(self, obj):
        if not obj.attachment:
            return None
        request = self.context.get('request')
        url = obj.attachment.url
        return request.build_absolute_uri(url) if request else url


class StaffNoticeSerializer(serializers.ModelSerializer):
    attachment_url = serializers.SerializerMethodField()

    class Meta:
        model = StaffNotice
        fields = '__all__'
        read_only_fields = ['id', 'session', 'created_at', 'updated_at']

    def get_attachment_url(self, obj):
        if not obj.attachment:
            return None
        request = self.context.get('request')
        url = obj.attachment.url
        return request.build_absolute_uri(url) if request else url


class HomeworkStudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = HomeworkStudent
        fields = ['id', 'student_id', 'student_name', 'admission_no']


class HomeworkSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    assigned_count = serializers.SerializerMethodField()
    assigned_students = HomeworkStudentSerializer(many=True, read_only=True)

    class Meta:
        model = Homework
        fields = '__all__'
        read_only_fields = ['id', 'session', 'created_at', 'updated_at']

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get('request')
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url

    def get_assigned_count(self, obj):
        return obj.assigned_students.count()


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
