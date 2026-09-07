# Hand-written for consistency with the same approach used in apps/fees/
# apps/masters this change — session_year -> session on NewAdmission.
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('students', '0001_initial'),
    ]

    operations = [
        migrations.RenameField(model_name='newadmission', old_name='session_year', new_name='session'),
    ]
