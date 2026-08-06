from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0022_student_group_branch_shift'),
    ]

    operations = [
        migrations.AddField(
            model_name='student',
            name='portal_username',
            field=models.CharField(blank=True, max_length=20, null=True, unique=True),
        ),
        migrations.AddField(
            model_name='student',
            name='portal_password',
            field=models.CharField(blank=True, max_length=20, null=True),
        ),
    ]
