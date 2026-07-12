from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('frontdesk', '0002_hrmcandidate'),
    ]

    operations = [
        migrations.CreateModel(
            name='HalfDayRecord',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('student_id', models.IntegerField()),
                ('admission_no', models.CharField(max_length=20)),
                ('student_name', models.CharField(max_length=200)),
                ('class_name', models.CharField(max_length=50)),
                ('section_name', models.CharField(blank=True, max_length=10)),
                ('taken_by', models.CharField(choices=[('father', 'Father'), ('mother', 'Mother'), ('guardian', 'Guardian'), ('other', 'Other')], max_length=10)),
                ('person_name', models.CharField(max_length=200)),
                ('mobile', models.CharField(max_length=15)),
                ('relation', models.CharField(blank=True, max_length=50)),
                ('leave_date', models.DateField()),
                ('leave_time', models.TimeField()),
                ('expected_return_time', models.TimeField(blank=True, null=True)),
                ('actual_return_time', models.TimeField(blank=True, null=True)),
                ('return_status', models.CharField(choices=[('returned', 'Returned'), ('not_returned', 'Not Returned')], default='not_returned', max_length=15)),
                ('reason', models.TextField()),
                ('remarks', models.TextField(blank=True)),
                ('created_by', models.IntegerField(blank=True, null=True)),
                ('updated_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'half_day_records',
                'ordering': ['-leave_date', '-created_at'],
            },
        ),
    ]
