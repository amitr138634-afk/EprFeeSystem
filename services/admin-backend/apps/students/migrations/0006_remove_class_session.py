"""Drop the ``session`` field from the ClassMaster / ClassSectionMaster models.

These models are ``managed = False`` (the class_master / class_section_master
tables are owned and migrated by fee-backend), so this migration only updates
Django's model state — it performs NO database DDL. The actual columns are
dropped by fee-backend's masters.0015 migration.
"""
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('students', '0005_alter_classsectionmaster_options'),
    ]

    operations = [
        migrations.RemoveField(model_name='classmaster', name='session'),
        migrations.RemoveField(model_name='classsectionmaster', name='session'),
    ]
