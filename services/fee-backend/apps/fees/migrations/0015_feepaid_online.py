from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0014_activitylog'),
    ]

    operations = [
        migrations.CreateModel(
            name='FeePaidOnline',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id', models.IntegerField()),
                ('admission_no', models.CharField(max_length=50)),
                ('student_name', models.CharField(max_length=200)),
                ('class_name', models.CharField(max_length=100)),
                ('section', models.CharField(blank=True, max_length=10)),
                ('session', models.CharField(max_length=20)),
                ('month', models.CharField(blank=True, max_length=20, null=True)),
                ('head1',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head2',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head3',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head4',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head5',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head6',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head7',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head8',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head9',  models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head10', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head11', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head12', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head13', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head14', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head15', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head16', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head17', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head18', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head19', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head20', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('total_amount', models.DecimalField(decimal_places=2, default=0, max_digits=10)),
                ('razorpay_order_id', models.CharField(max_length=100, unique=True)),
                ('razorpay_payment_id', models.CharField(blank=True, max_length=100, null=True)),
                ('razorpay_signature', models.CharField(blank=True, max_length=256, null=True)),
                ('status', models.CharField(choices=[('pending', 'Pending'), ('success', 'Success'), ('failed', 'Failed')], default='pending', max_length=10)),
                ('fee_paid_rec_no', models.CharField(blank=True, max_length=50, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'fee_paid_online',
                'ordering': ['-created_at'],
            },
        ),
    ]
