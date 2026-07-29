"""Drop the now-unused ``session`` columns from class_master and
class_section_master (classes / class-sections are no longer session-wise)."""
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0014_classmaster_sessionless_dedup'),
    ]

    operations = [
        migrations.RemoveField(model_name='classmaster', name='session'),
        migrations.RemoveField(model_name='classsectionmaster', name='session'),
    ]
