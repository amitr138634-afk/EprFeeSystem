from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0018_studentnotice_sender_type'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='staffnotice',
            name='department',
        ),
        migrations.AddField(
            model_name='staffnotice',
            name='staff_id',
            field=models.IntegerField(null=True, blank=True, db_index=True),
        ),
        migrations.AddField(
            model_name='staffnotice',
            name='sender',
            field=models.IntegerField(null=True, blank=True),
        ),
    ]
