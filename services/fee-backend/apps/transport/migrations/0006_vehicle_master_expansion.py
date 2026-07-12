from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('transport', '0005_vehicle_route_session'),
    ]

    operations = [
        migrations.AddField(model_name='vehiclemake', name='status', field=models.BooleanField(default=True)),
        migrations.AddField(model_name='vehiclemodel', name='description', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='vehiclemodel', name='status', field=models.BooleanField(default=True)),

        migrations.AddField(model_name='vehicle', name='vehicle_name', field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name='vehicle', name='vehicle_type', field=models.CharField(choices=[('bus', 'Bus'), ('van', 'Van'), ('car', 'Car'), ('other', 'Others')], default='bus', max_length=10)),
        migrations.AddField(model_name='vehicle', name='chassis_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='vehicle', name='engine_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='vehicle', name='fuel_type', field=models.CharField(choices=[('diesel', 'Diesel'), ('petrol', 'Petrol'), ('cng', 'CNG'), ('electric', 'Electric')], default='diesel', max_length=10)),
        migrations.AddField(model_name='vehicle', name='manufacturing_year', field=models.CharField(blank=True, max_length=4)),
        migrations.AddField(model_name='vehicle', name='purchase_date', field=models.DateField(blank=True, null=True)),

        migrations.AddField(model_name='vehicle', name='insurance_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='vehicle', name='fitness_certificate_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='vehicle', name='pollution_certificate_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='vehicle', name='pollution_expiry', field=models.DateField(blank=True, null=True)),
        migrations.AddField(model_name='vehicle', name='permit_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='vehicle', name='permit_expiry', field=models.DateField(blank=True, null=True)),

        migrations.AddField(model_name='vehicle', name='driver_license_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='vehicle', name='driver_license_expiry', field=models.DateField(blank=True, null=True)),

        migrations.AddField(model_name='vehicle', name='gps_available', field=models.BooleanField(default=False)),
        migrations.AddField(model_name='vehicle', name='gps_device_number', field=models.CharField(blank=True, max_length=50)),

        migrations.AddField(model_name='vehicle', name='remarks', field=models.TextField(blank=True)),

        migrations.AlterField(model_name='vehicle', name='vehicle_make', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to='transport.vehiclemake')),
        migrations.AlterField(model_name='vehicle', name='vehicle_model', field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to='transport.vehiclemodel')),
    ]
