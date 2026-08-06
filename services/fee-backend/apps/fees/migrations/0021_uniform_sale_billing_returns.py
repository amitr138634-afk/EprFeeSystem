import django.db.models.deletion
import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0020_alter_feeamount_session_blank'),
    ]

    operations = [
        migrations.AddField(
            model_name='uniformsale',
            name='admission_no',
            field=models.CharField(blank=True, max_length=20),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='class_name',
            field=models.CharField(blank=True, max_length=50),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='section',
            field=models.CharField(blank=True, max_length=20),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='sub_total',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='discount_type',
            field=models.CharField(choices=[('amount', 'Amount'), ('percent', 'Percent')], default='amount', max_length=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='discount_value',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='discount_amount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='gst_percent',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=5),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='gst_amount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='paid_amount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='due_amount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='status',
            field=models.CharField(choices=[('completed', 'Completed'), ('cancelled', 'Cancelled')], default='completed', max_length=10),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='remarks',
            field=models.CharField(blank=True, max_length=255),
        ),
        migrations.AddField(
            model_name='uniformsale',
            name='created_at',
            field=models.DateTimeField(auto_now_add=True, default=django.utils.timezone.now),
            preserve_default=False,
        ),
        migrations.AlterField(
            model_name='uniformsale',
            name='payment_mode',
            field=models.CharField(choices=[('cash', 'Cash'), ('upi', 'UPI'), ('card', 'Card'), ('bank_transfer', 'Bank Transfer')], default='cash', max_length=20),
        ),
        migrations.AlterModelOptions(
            name='uniformsale',
            options={'ordering': ['-created_at']},
        ),
        migrations.AddField(
            model_name='uniformsaleitem',
            name='returned_qty',
            field=models.IntegerField(default=0),
        ),
        migrations.CreateModel(
            name='UniformReturn',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('return_date', models.DateField(default=django.utils.timezone.now)),
                ('receipt_no', models.CharField(max_length=20, unique=True)),
                ('refund_amount', models.DecimalField(decimal_places=2, default=0, max_digits=10)),
                ('reason', models.CharField(blank=True, max_length=255)),
                ('processed_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('sale', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='returns', to='fees.uniformsale')),
            ],
            options={'db_table': 'uniform_returns', 'ordering': ['-created_at']},
        ),
        migrations.CreateModel(
            name='UniformReturnItem',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('quantity', models.IntegerField(default=1)),
                ('unit_price', models.DecimalField(decimal_places=2, max_digits=8)),
                ('refund_amount', models.DecimalField(decimal_places=2, max_digits=8)),
                ('sale_item', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='return_items', to='fees.uniformsaleitem')),
                ('uniform_return', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='items', to='fees.uniformreturn')),
            ],
            options={'db_table': 'uniform_return_items'},
        ),
    ]
