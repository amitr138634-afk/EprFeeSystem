from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('frontdesk', '0003_halfdayrecord'),
    ]

    operations = [
        migrations.AddField(
            model_name='halfdayrecord',
            name='photo',
            field=models.ImageField(blank=True, null=True, upload_to='half_day_photos/'),
        ),
    ]
