from django.db.models import Q
from rest_framework import serializers
from .models import Staff, Department, Designation, DepartmentDesignation, Shift, LeaveType, LeaveRequest, ShiftAssignment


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
    class_name = serializers.CharField(source='class_id.class_name', read_only=True)
    section_name = serializers.CharField(source='sec_id.section', read_only=True)
    blood_group_name = serializers.CharField(source='blood_group.name', read_only=True)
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
    class_name = serializers.CharField(source='class_id.class_name', read_only=True)
    section_name = serializers.CharField(source='sec_id.section', read_only=True)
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


class ShiftAssignmentSerializer(serializers.ModelSerializer):
    staff_name = serializers.CharField(source='staff.full_name', read_only=True)
    employee_id = serializers.CharField(source='staff.employee_id', read_only=True)
    shift_name = serializers.CharField(source='shift.name', read_only=True)
    shift_timing = serializers.SerializerMethodField()

    class Meta:
        model = ShiftAssignment
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_shift_timing(self, obj):
        return f'{obj.shift.start_time.strftime("%H:%M")} - {obj.shift.end_time.strftime("%H:%M")}'

    def validate(self, attrs):
        staff = attrs.get('staff', getattr(self.instance, 'staff', None))
        effective_from = attrs.get('effective_from', getattr(self.instance, 'effective_from', None))
        effective_to = attrs.get('effective_to', getattr(self.instance, 'effective_to', None))
        status = attrs.get('status', getattr(self.instance, 'status', 'active'))
        if status == 'active' and staff and effective_from:
            # Overlap check: any other active row for this staff whose range
            # intersects [effective_from, effective_to or +inf).
            qs = ShiftAssignment.objects.filter(staff=staff, status='active')
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            qs = qs.filter(Q(effective_to__isnull=True) | Q(effective_to__gte=effective_from))
            if effective_to:
                qs = qs.filter(effective_from__lte=effective_to)
            if qs.exists():
                raise serializers.ValidationError(
                    'This staff member already has an active shift assignment overlapping these dates. '
                    'End the existing assignment first or adjust the date range.'
                )
        return attrs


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
