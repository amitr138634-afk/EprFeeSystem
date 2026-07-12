from django.contrib import admin

from .models import Menu, Role, RoleMenuPermission


@admin.register(Menu)
class MenuAdmin(admin.ModelAdmin):
    list_display = ('code', 'label', 'panel', 'parent', 'url_path', 'display_order', 'is_active')
    list_filter = ('panel', 'is_active')
    search_fields = ('code', 'label')


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ('name', 'panel', 'is_active')
    list_filter = ('panel', 'is_active')
    search_fields = ('name',)


@admin.register(RoleMenuPermission)
class RoleMenuPermissionAdmin(admin.ModelAdmin):
    list_display = ('role', 'menu')
    list_filter = ('role__panel',)
