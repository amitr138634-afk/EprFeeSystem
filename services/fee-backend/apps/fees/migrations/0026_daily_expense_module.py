# Hand-written: Administration > Accounting > Daily Expense models.
# makemigrations' autodetector can't run for this app right now — it hits
# pre-existing, unrelated drift on StudentFeeDetail.stu_id (a field with no
# migration yet, predating this change) and aborts. This migration only
# covers the four new models added in this change; it does not touch
# StudentFeeDetail or any other existing table.

import django.db.models.deletion
from django.db import migrations, models
import django.utils.timezone


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0025_staffsalarymonthly'),
    ]

    operations = [
        migrations.CreateModel(
            name='ExpenseHead',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=100, unique=True)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={
                'db_table': 'expense_heads',
                'ordering': ['name'],
            },
        ),
        migrations.CreateModel(
            name='ExpenseAccount',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=100, unique=True)),
                ('account_type', models.CharField(choices=[('cash', 'Cash'), ('bank', 'Bank')], default='cash', max_length=10)),
                ('bank_name', models.CharField(blank=True, max_length=100)),
                ('account_number', models.CharField(blank=True, max_length=50)),
                ('opening_balance', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={
                'db_table': 'expense_accounts',
                'ordering': ['name'],
            },
        ),
        migrations.CreateModel(
            name='ExpenseSubhead',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=100)),
                ('is_active', models.BooleanField(default=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('head', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='subheads', to='fees.expensehead')),
            ],
            options={
                'db_table': 'expense_subheads',
                'ordering': ['name'],
                'unique_together': {('head', 'name')},
            },
        ),
        migrations.CreateModel(
            name='DailyExpense',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('date', models.DateField(default=django.utils.timezone.now)),
                ('amount', models.DecimalField(decimal_places=2, max_digits=12)),
                ('paid_to', models.CharField(blank=True, max_length=150)),
                ('remarks', models.CharField(blank=True, max_length=255)),
                ('session', models.CharField(blank=True, max_length=20)),
                ('created_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('account', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='expenses', to='fees.expenseaccount')),
                ('head', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='expenses', to='fees.expensehead')),
                ('subhead', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='expenses', to='fees.expensesubhead')),
            ],
            options={
                'db_table': 'daily_expenses',
                'ordering': ['-date', '-created_at'],
            },
        ),
    ]
