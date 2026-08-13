from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('transport', '0006_vehicle_master_expansion'),
    ]

    operations = [
        migrations.AddField(
            model_name='route',
            name='incharge_staff_ids',
            field=models.JSONField(blank=True, default=list),
        ),
    ]
