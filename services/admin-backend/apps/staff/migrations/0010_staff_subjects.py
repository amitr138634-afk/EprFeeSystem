from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('staff', '0009_add_staff_salary_detail'),
        ('timetable', '0005_subject_session'),
    ]

    operations = [
        migrations.AddField(
            model_name='staff',
            name='subjects',
            field=models.ManyToManyField(blank=True, related_name='teachers', to='timetable.subject'),
        ),
    ]
