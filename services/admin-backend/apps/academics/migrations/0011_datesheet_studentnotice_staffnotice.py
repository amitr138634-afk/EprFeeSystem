from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0010_signaturemaster_redesign'),
    ]

    operations = [
        migrations.CreateModel(
            name='DateSheet',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('exam_date', models.DateField()),
                ('class_name', models.CharField(max_length=50)),
                ('section_name', models.CharField(blank=True, max_length=50)),
                ('subject', models.CharField(max_length=100)),
                ('test', models.CharField(max_length=100)),
                ('syllabus', models.TextField(blank=True)),
                ('session_year', models.CharField(blank=True, default='', max_length=20)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'db_table': 'date_sheets', 'ordering': ['-exam_date', 'id']},
        ),
        migrations.CreateModel(
            name='StudentNotice',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('notice_date', models.DateField()),
                ('class_name', models.CharField(max_length=50)),
                ('section_name', models.CharField(blank=True, max_length=50)),
                ('sender', models.CharField(blank=True, max_length=150)),
                ('heading', models.CharField(max_length=255)),
                ('message', models.TextField(blank=True)),
                ('attachment', models.FileField(blank=True, null=True, upload_to='student_notices/')),
                ('session_year', models.CharField(blank=True, default='', max_length=20)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'db_table': 'student_notices', 'ordering': ['-notice_date', '-id']},
        ),
        migrations.CreateModel(
            name='StaffNotice',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('notice_date', models.DateField()),
                ('heading', models.CharField(max_length=255)),
                ('department', models.CharField(blank=True, max_length=100)),
                ('message', models.TextField(blank=True)),
                ('attachment', models.FileField(blank=True, null=True, upload_to='staff_notices/')),
                ('session_year', models.CharField(blank=True, default='', max_length=20)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'db_table': 'staff_notices', 'ordering': ['-notice_date', '-id']},
        ),
    ]
