import uuid
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0015_testschedule'),
    ]

    operations = [
        migrations.AddField(
            model_name='studentnotice',
            name='class_id',
            field=models.IntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name='studentnotice',
            name='section_id',
            field=models.IntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name='studentnotice',
            name='stu_id',
            field=models.IntegerField(null=True, blank=True, db_index=True),
        ),
        migrations.AddField(
            model_name='studentnotice',
            name='batch_id',
            field=models.UUIDField(default=uuid.uuid4, db_index=True),
        ),
    ]
