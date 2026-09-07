from rest_framework import serializers
from .models import Subject, Period, Timetable, SubstituteTeacher
from apps.students.models import ClassSectionMaster


class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ['id', 'name', 'status', 'session', 'created_at', 'updated_at']
        read_only_fields = ['id', 'session', 'created_at', 'updated_at']


class PeriodSerializer(serializers.ModelSerializer):
    duration_minutes = serializers.ReadOnlyField()
    
    class Meta:
        model = Period
        fields = ['id', 'name', 'start_time', 'end_time', 'period_order', 'is_break', 'status', 'duration_minutes', 'created_at', 'updated_at']
        read_only_fields = ['id', 'duration_minutes', 'created_at', 'updated_at']


class TimetableSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    teacher_name = serializers.CharField(source='teacher.full_name', read_only=True)
    period_name = serializers.CharField(source='period.name', read_only=True)
    period_time = serializers.SerializerMethodField()
    class_name = serializers.CharField(source='class_id.class_name', read_only=True)
    section_names = serializers.SerializerMethodField()
    # Frontend still sends ClassSectionMaster ids here (its dropdown is
    # built from class-scoped ClassSectionMaster rows) — validated against
    # that queryset, then translated to the real SectionMaster ids that
    # `sec_id` (the M2M) actually stores, in create()/update() below.
    sections_list = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=ClassSectionMaster.objects.all(),
        write_only=True,
        required=False
    )

    class Meta:
        model = Timetable
        fields = ['id', 'class_id', 'sec_id', 'sections_list', 'day', 'period', 'subject', 'teacher',
                  'room', 'session', 'subject_name', 'teacher_name', 'period_name',
                  'period_time', 'class_name', 'section_names']
        read_only_fields = ['id', 'sec_id']

    def get_period_time(self, obj):
        return f'{obj.period.start_time} - {obj.period.end_time}'

    def get_section_names(self, obj):
        return [s.section for s in obj.sec_id.all()]

    def _to_section_masters(self, class_sections):
        return [cs.section_master for cs in class_sections if cs.section_master_id]

    def create(self, validated_data):
        class_sections = validated_data.pop('sections_list', [])
        timetable = Timetable.objects.create(**validated_data)
        if class_sections:
            timetable.sec_id.set(self._to_section_masters(class_sections))
        return timetable

    def update(self, instance, validated_data):
        class_sections = validated_data.pop('sections_list', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if class_sections is not None:
            instance.sec_id.set(self._to_section_masters(class_sections))
        return instance


class SubstituteTeacherSerializer(serializers.ModelSerializer):
    original_teacher_name = serializers.CharField(source='original_teacher.full_name', read_only=True)
    substitute_teacher_name = serializers.CharField(source='substitute_teacher.full_name', read_only=True)
    timetable_details = serializers.SerializerMethodField()

    class Meta:
        model = SubstituteTeacher
        fields = '__all__'
        read_only_fields = ['id', 'created_at']
        # DRF auto-adds a UniqueTogetherValidator for the model's
        # unique_together, which would fire before validate() below and
        # produce a generic "must make a unique set" message instead of the
        # friendly one. validate() already does this check itself (and the
        # DB constraint remains as a race-condition backstop), so suppress
        # the auto validator here.
        validators = []

    def validate(self, attrs):
        # A (timetable slot, date) can only ever have one substitute — give
        # a clear, specific error naming the existing substitute instead of
        # letting this fall through to the model's unique_together
        # constraint (which would surface as a generic "must make a unique
        # set" DB-validator message).
        date = attrs.get('date', getattr(self.instance, 'date', None))
        timetable = attrs.get('timetable', getattr(self.instance, 'timetable', None))
        if date and timetable:
            qs = SubstituteTeacher.objects.filter(date=date, timetable=timetable)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            existing = qs.select_related('substitute_teacher').first()
            if existing:
                raise serializers.ValidationError(
                    f'{existing.substitute_teacher.full_name} is already assigned as substitute for this '
                    f'period on {date}. Remove that assignment first if you want to change the substitute.'
                )
        return attrs

    def get_timetable_details(self, obj):
        """Get class, period, subject details from timetable"""
        if obj.timetable:
            return {
                'class_name': obj.timetable.class_id.class_name,
                'period_name': obj.timetable.period.name,
                'period_time': f"{obj.timetable.period.start_time} - {obj.timetable.period.end_time}",
                'subject_name': obj.timetable.subject.name if obj.timetable.subject else '-',
                'day': obj.timetable.get_day_display()
            }
        return None
