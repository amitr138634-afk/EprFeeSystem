import base64
import uuid

from django.core.files.base import ContentFile
from rest_framework import serializers
from .models import Visitor, ShortLeave, Feedback, AuthorisedPerson, HRMLetter, HRMCandidate, HalfDayRecord, HalfDayRequest


class VisitorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Visitor
        fields = '__all__'
        read_only_fields = ['id', 'visit_date', 'in_time']


class ShortLeaveSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShortLeave
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class HalfDayRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = HalfDayRequest
        fields = '__all__'
        read_only_fields = [
            'id', 'student_id', 'admission_no', 'student_name', 'class_name', 'section_name',
            'status', 'reviewed_by_name', 'review_remarks', 'reviewed_at', 'created_at',
        ]


class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class AuthorisedPersonSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuthorisedPerson
        fields = '__all__'


class HRMLetterSerializer(serializers.ModelSerializer):
    class Meta:
        model = HRMLetter
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class HRMCandidateSerializer(serializers.ModelSerializer):
    class Meta:
        model = HRMCandidate
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']


class HalfDayRecordSerializer(serializers.ModelSerializer):
    # Webcam capture arrives as a base64 data URL over JSON (write-only);
    # `photo` (ImageField) is read-only and exposed as an absolute URL.
    photo_data = serializers.CharField(write_only=True, required=False, allow_blank=True, allow_null=True)
    photo = serializers.SerializerMethodField()

    class Meta:
        model = HalfDayRecord
        fields = '__all__'
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_photo(self, obj):
        if not obj.photo:
            return None
        url = obj.photo.url
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url

    def _decode(self, data_url):
        """Turn a `data:image/jpeg;base64,...` string into a saved image file."""
        if ';base64,' in data_url:
            header, b64 = data_url.split(';base64,', 1)
            ext = header.split('/')[-1].split(';')[0] or 'jpg'
        else:
            b64, ext = data_url, 'jpg'
        if ext == 'jpeg':
            ext = 'jpg'
        return ContentFile(base64.b64decode(b64), name=f'halfday_{uuid.uuid4().hex[:10]}.{ext}')

    def create(self, validated_data):
        photo_data = validated_data.pop('photo_data', None)
        instance = super().create(validated_data)
        if photo_data:
            instance.photo = self._decode(photo_data)
            instance.save(update_fields=['photo'])
        return instance

    def update(self, instance, validated_data):
        photo_data = validated_data.pop('photo_data', None)
        instance = super().update(instance, validated_data)
        if photo_data:
            instance.photo = self._decode(photo_data)
            instance.save(update_fields=['photo'])
        return instance
