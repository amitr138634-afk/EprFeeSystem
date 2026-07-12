from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0012_transport_columns_and_discount_audit'),
    ]

    operations = [
        migrations.CreateModel(
            name='DiscountCategory',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=100)),
                ('session', models.CharField(blank=True, max_length=20)),
                ('status', models.BooleanField(default=True)),
                ('head1_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head1_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head2_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head2_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head3_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head3_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head4_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head4_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head5_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head5_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head6_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head6_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head7_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head7_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head8_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head8_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head9_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head9_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head10_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head10_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head11_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head11_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head12_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head12_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head13_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head13_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head14_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head14_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head15_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head15_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head16_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head16_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head17_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head17_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head18_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head18_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head19_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head19_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('head20_type', models.CharField(blank=True, choices=[('percent', 'Percent'), ('amount', 'Amount')], max_length=10, null=True)),
                ('head20_value', models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'discount_categories',
                'ordering': ['name'],
            },
        ),
    ]
