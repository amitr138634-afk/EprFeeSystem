from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0016_transfer_certificate'),
    ]

    operations = [
        migrations.AddField(
            model_name='transfercertificate',
            name='first_admission_date',
            field=models.DateField(blank=True, null=True),
        ),
        migrations.RemoveField(
            model_name='transfercertificate',
            name='dob_admission_register',
        ),
        migrations.AddField(
            model_name='transfercertificate',
            name='dob_date',
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='transfercertificate',
            name='last_section_studied',
            field=models.CharField(blank=True, max_length=20),
        ),
        migrations.AlterField(
            model_name='transfercertificate',
            name='first_admission_class',
            field=models.CharField(blank=True, max_length=50),
        ),
        migrations.AlterField(
            model_name='transfercertificate',
            name='qualified_promotion_to',
            field=models.CharField(blank=True, max_length=50),
        ),
    ]
