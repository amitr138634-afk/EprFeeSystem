from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('students', '0004_sessionmaster_remove_section_class_ref_and_more'),
        ('academics', '0014_chapter_studymaterial'),
    ]

    operations = [
        migrations.CreateModel(
            name='TestSchedule',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('session', models.CharField(max_length=10)),
                ('created_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('test', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='schedules', to='academics.test')),
                ('class_ref', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='students.classmaster')),
                ('section', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='students.classsectionmaster')),
            ],
            options={
                'db_table': 'test_schedules',
                'unique_together': {('test', 'section', 'session')},
            },
        ),
    ]
