from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0024_idcard'),
    ]

    operations = [
        migrations.CreateModel(
            name='StaffSalaryMonthly',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('staff_id', models.IntegerField(db_index=True)),
                ('employee_id', models.CharField(blank=True, max_length=20)),
                ('full_name', models.CharField(blank=True, max_length=200)),
                ('department', models.CharField(blank=True, max_length=100)),
                ('designation', models.CharField(blank=True, max_length=100)),
                ('month', models.CharField(choices=[('apr', 'April'), ('may', 'May'), ('jun', 'June'), ('jul', 'July'), ('aug', 'August'), ('sep', 'September'), ('oct', 'October'), ('nov', 'November'), ('dec', 'December'), ('jan', 'January'), ('feb', 'February'), ('mar', 'March')], max_length=3)),
                ('session', models.CharField(max_length=20)),
                ('basic', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('hra', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('ta', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('da', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('actual_salary', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('pf', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('esi', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('tds', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('other_deduction', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('net_salary', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('bank_name', models.CharField(blank=True, max_length=100)),
                ('account_no', models.CharField(blank=True, max_length=20)),
                ('ifsc_code', models.CharField(blank=True, max_length=15)),
                ('is_finalized', models.BooleanField(default=False)),
                ('generated_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'staff_salary_monthly',
                'ordering': ['full_name'],
            },
        ),
        migrations.AlterUniqueTogether(
            name='staffsalarymonthly',
            unique_together={('staff_id', 'month', 'session')},
        ),
    ]
