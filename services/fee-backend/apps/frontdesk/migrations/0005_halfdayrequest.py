from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('frontdesk', '0004_halfdayrecord_photo'),
    ]

    operations = [
        migrations.CreateModel(
            name='HalfDayRequest',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('student_id', models.IntegerField(db_index=True)),
                ('admission_no', models.CharField(blank=True, max_length=20)),
                ('student_name', models.CharField(blank=True, max_length=200)),
                ('class_name', models.CharField(blank=True, max_length=50)),
                ('section_name', models.CharField(blank=True, max_length=10)),
                ('request_date', models.DateField()),
                ('reason', models.TextField()),
                ('status', models.CharField(choices=[('pending', 'Pending'), ('approved', 'Approved'), ('rejected', 'Rejected')], default='pending', max_length=10)),
                ('reviewed_by_name', models.CharField(blank=True, max_length=100)),
                ('review_remarks', models.CharField(blank=True, max_length=255)),
                ('reviewed_at', models.DateTimeField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={'db_table': 'half_day_requests', 'ordering': ['-created_at']},
        ),
    ]
