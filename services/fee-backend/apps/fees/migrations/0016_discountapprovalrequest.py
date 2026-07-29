from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0015_feepaid_online'),
    ]

    operations = [
        migrations.CreateModel(
            name='DiscountApprovalRequest',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id',            models.IntegerField()),
                ('student_name',      models.CharField(blank=True, max_length=200)),
                ('admission_no',      models.CharField(blank=True, max_length=20)),
                ('class_name',        models.CharField(blank=True, max_length=50)),
                ('section',           models.CharField(blank=True, max_length=10)),
                ('session',           models.CharField(max_length=20)),
                ('category_id',       models.IntegerField(blank=True, null=True)),
                ('category_name',     models.CharField(blank=True, max_length=100)),
                ('rows',              models.JSONField(default=list)),
                ('total_amount',      models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('request_remarks',   models.CharField(blank=True, max_length=300)),
                ('status',            models.CharField(choices=[('pending', 'Pending'), ('approved', 'Approved'), ('rejected', 'Rejected')], default='pending', max_length=10)),
                ('requested_by',      models.IntegerField(blank=True, null=True)),
                ('requested_by_name', models.CharField(blank=True, max_length=200)),
                ('reviewed_by',       models.IntegerField(blank=True, null=True)),
                ('reviewed_by_name',  models.CharField(blank=True, max_length=200)),
                ('review_remarks',    models.CharField(blank=True, max_length=300)),
                ('created_at',        models.DateTimeField(auto_now_add=True)),
                ('reviewed_at',       models.DateTimeField(blank=True, null=True)),
            ],
            options={'db_table': 'discount_approval_requests', 'ordering': ['-created_at']},
        ),
    ]
