from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0021_sectionmaster_display_order'),
    ]

    operations = [
        migrations.AddField(
            model_name='student',
            name='group',
            field=models.CharField(blank=True, max_length=50),
        ),
        migrations.AddField(
            model_name='student',
            name='branch',
            field=models.CharField(blank=True, max_length=50),
        ),
        migrations.AddField(
            model_name='student',
            name='shift',
            field=models.CharField(blank=True, max_length=50),
        ),
    ]
