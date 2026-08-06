from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0023_student_portal_credentials'),
    ]

    operations = [
        migrations.RenameField(
            model_name='student',
            old_name='portal_username',
            new_name='username',
        ),
        migrations.RenameField(
            model_name='student',
            old_name='portal_password',
            new_name='password',
        ),
    ]
