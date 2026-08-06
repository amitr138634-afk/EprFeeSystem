from django.db import migrations, models
import django.db.models.deletion


STATUS_TEXT_TO_CODE = {
    'present': 'P',
    'absent': 'A',
    'late': 'L',
    'half_day': 'HD',
    'leave': 'LV',
}


def convert_status_forward(apps, schema_editor):
    StudentAttendance = apps.get_model('attendance', 'StudentAttendance')
    db_alias = schema_editor.connection.alias
    for text, code in STATUS_TEXT_TO_CODE.items():
        StudentAttendance.objects.using(db_alias).filter(status=text).update(status=code)


def convert_status_backward(apps, schema_editor):
    StudentAttendance = apps.get_model('attendance', 'StudentAttendance')
    db_alias = schema_editor.connection.alias
    for text, code in STATUS_TEXT_TO_CODE.items():
        StudentAttendance.objects.using(db_alias).filter(status=code).update(status=text)


class Migration(migrations.Migration):

    dependencies = [
        ('attendance', '0001_initial'),
    ]

    operations = [
        migrations.AlterUniqueTogether(
            name='studentattendance',
            unique_together=set(),
        ),
        migrations.RenameField(
            model_name='studentattendance',
            old_name='student',
            new_name='stu',
        ),
        migrations.AlterUniqueTogether(
            name='studentattendance',
            unique_together={('stu', 'date')},
        ),
        migrations.AlterField(
            model_name='studentattendance',
            name='status',
            field=models.CharField(
                choices=[
                    ('P', 'Present'),
                    ('A', 'Absent'),
                    ('L', 'Late'),
                    ('HD', 'Half Day'),
                    ('LV', 'Leave'),
                ],
                default='P',
                max_length=10,
            ),
        ),
        migrations.RunPython(convert_status_forward, convert_status_backward),
    ]
