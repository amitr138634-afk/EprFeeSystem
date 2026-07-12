from django.apps import AppConfig


class RbacTenantConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.rbac_tenant'
    label = 'rbac_tenant'
