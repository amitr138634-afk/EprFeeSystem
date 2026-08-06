from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0020_homework_stu_fanout'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='homework',
            name='subject',
        ),
        migrations.AddField(
            model_name='homework',
            name='subject_id',
            field=models.IntegerField(null=True, blank=True),
        ),
    ]
