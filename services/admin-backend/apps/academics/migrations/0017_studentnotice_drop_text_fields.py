from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0016_studentnotice_stu_fanout'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='studentnotice',
            name='class_name',
        ),
        migrations.RemoveField(
            model_name='studentnotice',
            name='section_name',
        ),
        migrations.RemoveField(
            model_name='studentnotice',
            name='batch_id',
        ),
        # sender flips from a display-name CharField to a poster-id
        # IntegerField — existing text values ('sourabh rana' etc.) can't be
        # cast to integers, so this drops and re-adds rather than altering
        # in place.
        migrations.RemoveField(
            model_name='studentnotice',
            name='sender',
        ),
        migrations.AddField(
            model_name='studentnotice',
            name='sender',
            field=models.IntegerField(null=True, blank=True),
        ),
    ]
