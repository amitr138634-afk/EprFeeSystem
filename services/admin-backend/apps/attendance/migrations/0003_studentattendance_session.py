from django.db import migrations, models


def backfill_session(apps, schema_editor):
    StudentAttendance = apps.get_model('attendance', 'StudentAttendance')
    db_alias = schema_editor.connection.alias
    # Existing rows predate the session field and were all marked for dates
    # falling in the 2026-2027 academic session (Apr-Mar) — backfill so they
    # stay visible once reads are session-scoped, rather than silently
    # vanishing under the current session filter.
    StudentAttendance.objects.using(db_alias).filter(session='').update(session='2026-2027')


def noop_backward(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('attendance', '0002_studentattendance_stu_status_codes'),
    ]

    operations = [
        migrations.AddField(
            model_name='studentattendance',
            name='session',
            field=models.CharField(blank=True, default='', max_length=20),
        ),
        migrations.RunPython(backfill_session, noop_backward),
    ]
