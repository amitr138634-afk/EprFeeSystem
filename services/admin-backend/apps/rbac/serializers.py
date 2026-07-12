from rest_framework import serializers

from .models import Menu, Role


class MenuSerializer(serializers.ModelSerializer):
    class Meta:
        model = Menu
        fields = ['id', 'code', 'label', 'panel', 'parent', 'icon', 'url_path', 'display_order', 'is_active']


class MenuTreeSerializer(serializers.ModelSerializer):
    children = serializers.SerializerMethodField()

    class Meta:
        model = Menu
        fields = ['id', 'code', 'label', 'panel', 'icon', 'url_path', 'display_order', 'children']

    def get_children(self, obj):
        kids = getattr(obj, '_kids', [])
        return MenuTreeSerializer(kids, many=True).data


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ['id', 'name', 'panel', 'is_active', 'created_at']
        read_only_fields = ['id', 'created_at']

    def update(self, instance, validated_data):
        # Panel is immutable after creation (roles are referenced by UserRole +
        # RoleMenuPermission scoped to that panel).
        validated_data.pop('panel', None)
        return super().update(instance, validated_data)
