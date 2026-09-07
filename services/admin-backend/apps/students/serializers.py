from rest_framework import serializers
from .models import Student, ClassMaster, ClassSectionMaster, SessionMaster, BloodGroupMaster
from .utils import resolve_student_class_section


class BloodGroupMasterSerializer(serializers.ModelSerializer):
    class Meta:
        model = BloodGroupMaster
        fields = ['id', 'name', 'status']


class ClassSectionMasterSerializer(serializers.ModelSerializer):
    class_name = serializers.CharField(source='class_master.class_name', read_only=True)

    class Meta:
        model = ClassSectionMaster
        # `id` is this join-row's own id — still useful for the frontend to
        # key/dedupe rows in a class-scoped section list, but no longer what
        # gets submitted anywhere. `section_master` is the real SectionMaster
        # id — every "class_id/sec_id" model now stores THIS value (paired
        # with the already-known class_id), not this row's own id. This table
        # stays purely a lookup for "which sections exist under this class".
        fields = ['id', 'class_master', 'class_name', 'section_master', 'section_name', 'status']


class ClassMasterSerializer(serializers.ModelSerializer):
    sections = ClassSectionMasterSerializer(many=True, read_only=True)

    class Meta:
        model = ClassMaster
        fields = ['id', 'class_name', 'display_order', 'status', 'sections']


class StudentSerializer(serializers.ModelSerializer):
    # class_id/sec_id (from fields='__all__') are the raw, writable
    # ClassMaster/SectionMaster ids. These extra fields expose resolved
    # display names alongside them — class_name/status match the field
    # names ViewStudent.jsx already reads (Student.status was replaced by
    # is_shown/tc_issue on the model; this derives the same display string).
    class_display_name = serializers.SerializerMethodField()
    section_display_name = serializers.SerializerMethodField()
    class_name = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = Student
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_class_display_name(self, obj):
        return resolve_student_class_section(obj)[0]

    def get_section_display_name(self, obj):
        return resolve_student_class_section(obj)[1]

    def get_class_name(self, obj):
        return resolve_student_class_section(obj)[0]

    def get_status(self, obj):
        if obj.tc_issue == 'YES':
            return 'tc_issued'
        return 'active' if obj.is_shown == 'YES' else 'inactive'


class StudentListSerializer(serializers.ModelSerializer):
    """Read-only listing, field selection via `fields=` (see __init__) — the
    Student List page's field picker uses this to show only the columns the
    user chose, matching fee-frontend's DynamicReport field-picker pattern
    (see students-dynamic-report memory)."""
    # class_name/section show resolved display names, not raw ids.
    class_name = serializers.SerializerMethodField()
    section = serializers.SerializerMethodField()
    # Student.status was replaced by is_shown/tc_issue (fee-backend); this
    # derives the same 'active'/'inactive'/'tc_issued' string the frontend
    # already expects, so no frontend change is needed here.
    status = serializers.SerializerMethodField()

    class Meta:
        model = Student
        fields = [
            'id', 'admission_no', 'roll_no', 'student_name', 'father_name', 'mother_name',
            'father_mobile', 'mother_mobile', 'father_email', 'mother_email', 'date_of_birth',
            'gender', 'class_name', 'section', 'type', 'admission_date', 'status', 'session',
        ]

    def __init__(self, *args, **kwargs):
        fields = kwargs.pop('fields', None)
        super().__init__(*args, **kwargs)
        if fields is not None:
            allowed = set(fields) | {'id'}
            for name in set(self.fields) - allowed:
                self.fields.pop(name)

    def get_class_name(self, obj):
        return resolve_student_class_section(obj)[0]

    def get_section(self, obj):
        return resolve_student_class_section(obj)[1]

    def get_status(self, obj):
        if obj.tc_issue == 'YES':
            return 'tc_issued'
        return 'active' if obj.is_shown == 'YES' else 'inactive'


class ClassStrengthSerializer(serializers.Serializer):
    class_name = serializers.CharField()
    total = serializers.IntegerField()
    boys = serializers.IntegerField()
    girls = serializers.IntegerField()


class SessionMasterSerializer(serializers.ModelSerializer):
    class Meta:
        model = SessionMaster
        fields = ['id', 'session_year', 'status', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def validate_session_year(self, value):
        # Validate format: YYYY-YYYY
        if len(value) != 9 or value[4] != '-':
            raise serializers.ValidationError('Session year format should be YYYY-YYYY (e.g., 2024-2025)')
        
        try:
            start_year = int(value[:4])
            end_year = int(value[5:])
            if end_year != start_year + 1:
                raise serializers.ValidationError('End year should be start year + 1')
        except ValueError:
            raise serializers.ValidationError('Invalid year format')
        
        return value

