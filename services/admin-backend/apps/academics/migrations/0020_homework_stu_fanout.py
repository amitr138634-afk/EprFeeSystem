from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0019_staffnotice_stu_fanout'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='homework',
            name='class_name',
        ),
        migrations.RemoveField(
            model_name='homework',
            name='section_name',
        ),
        migrations.AddField(
            model_name='homework',
            name='class_id',
            field=models.IntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name='homework',
            name='section_id',
            field=models.IntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name='homework',
            name='sender',
            field=models.IntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name='homework',
            name='sender_type',
            field=models.CharField(
                blank=True, default='',
                choices=[('admin', 'Admin'), ('teacher', 'Teacher')],
                max_length=10,
            ),
        ),
        migrations.RenameField(
            model_name='homeworkstudent',
            old_name='student_id',
            new_name='stu_id',
        ),
    ]
