from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0012_rename_session_year_to_session'),
    ]

    operations = [
        migrations.CreateModel(
            name='Homework',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('homework_date', models.DateField()),
                ('class_name', models.CharField(max_length=50)),
                ('section_name', models.CharField(blank=True, max_length=50)),
                ('subject', models.CharField(max_length=100)),
                ('description', models.TextField(blank=True)),
                ('file', models.FileField(blank=True, null=True, upload_to='homework/')),
                ('link', models.CharField(blank=True, max_length=500)),
                ('session', models.CharField(blank=True, default='', max_length=20)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'db_table': 'homework', 'ordering': ['-homework_date', '-id']},
        ),
        migrations.CreateModel(
            name='HomeworkStudent',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('student_id', models.IntegerField()),
                ('student_name', models.CharField(blank=True, max_length=200)),
                ('admission_no', models.CharField(blank=True, max_length=30)),
                ('homework', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='assigned_students', to='academics.homework')),
            ],
            options={'db_table': 'homework_students', 'ordering': ['id']},
        ),
    ]
