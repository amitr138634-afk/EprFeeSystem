from rest_framework import serializers
from .models import Staff, Department, Designation, DepartmentDesignation, Shift, LeaveType, LeaveRequest


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = '__all__'


class DesignationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Designation
        fields = '__all__'


class DepartmentDesignationSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    designation_names = serializers.SerializerMethodField()
    designation_count = serializers.SerializerMethodField()
    
    class Meta:
        model = DepartmentDesignation
        fields = '__all__'
    
    def get_designation_names(self, obj):
        return [d.name for d in obj.designations.filter(status='active')]
    
    def get_designation_count(self, obj):
        return obj.designations.count()


class StaffSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    department_name = serializers.CharField(source='department.name', read_only=True)
    designation_name = serializers.CharField(source='designation.name', read_only=True)
    class_name = serializers.CharField(source='class_assigned.class_name', read_only=True)
    section_name = serializers.CharField(source='section_assigned.section_name', read_only=True)
    # `subjects` itself (a plain PrimaryKeyRelatedField list, via fields='__all__')
    # is what's read/written for the multi-select; this is just for display.
    subject_names = serializers.SerializerMethodField()

    class Meta:
        model = Staff
        fields = '__all__'  # username + password are plain fields (no hashing for now)
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_subject_names(self, obj):
        return list(obj.subjects.values_list('name', flat=True))

    def validate_username(self, value):
        value = (value or '').strip()
        if value:
            qs = Staff.objects.filter(username=value)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError('Username already in use by another staff.')
        return value


class StaffListSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    department_name = serializers.CharField(source='department.name', read_only=True)
    designation_name = serializers.CharField(source='designation.name', read_only=True)
    class_name = serializers.CharField(source='class_assigned.class_name', read_only=True)
    section_name = serializers.CharField(source='section_assigned.section_name', read_only=True)
    subject_names = serializers.SerializerMethodField()

    class Meta:
        model = Staff
        fields = [
            'id', 'employee_id', 'full_name', 'first_name', 'last_name',
            'email', 'phone', 'department_name', 'designation_name',
            'class_name', 'section_name', 'subject_names', 'staff_type', 'photo', 'status', 'joining_date'
        ]

    def get_subject_names(self, obj):
        return list(obj.subjects.values_list('name', flat=True))


class ShiftSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shift
        fields = '__all__'


class LeaveTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveType
        fields = '__all__'


class LeaveRequestSerializer(serializers.ModelSerializer):
    staff_name = serializers.CharField(source='staff.full_name', read_only=True)
    employee_id = serializers.CharField(source='staff.employee_id', read_only=True)
    department_name = serializers.CharField(source='staff.department.name', read_only=True)
    leave_type_name = serializers.CharField(source='leave_type.name', read_only=True)
    days = serializers.SerializerMethodField()

    class Meta:
        model = LeaveRequest
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    def get_days(self, obj):
        return (obj.to_date - obj.from_date).days + 1
