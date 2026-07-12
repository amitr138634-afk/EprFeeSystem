from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0012_certificatemaster_studentcertificate'),
    ]

    operations = [
        migrations.AddField(model_name='student', name='house', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='student', name='blood_group', field=models.CharField(blank=True, max_length=10)),
    ]
