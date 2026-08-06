import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0021_uniform_sale_billing_returns'),
    ]

    operations = [
        migrations.CreateModel(
            name='StudentAdditionalHead',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id', models.IntegerField(db_index=True)),
                ('month', models.CharField(choices=[('apr', 'April'), ('may', 'May'), ('jun', 'June'), ('jul', 'July'), ('aug', 'August'), ('sep', 'September'), ('oct', 'October'), ('nov', 'November'), ('dec', 'December'), ('jan', 'January'), ('feb', 'February'), ('mar', 'March')], max_length=3)),
                ('session', models.CharField(max_length=20)),
                ('amount', models.DecimalField(decimal_places=2, max_digits=10)),
                ('assigned_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('additional_head', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='assignments', to='fees.additionalfee')),
            ],
            options={'db_table': 'student_additional_heads', 'ordering': ['-created_at']},
        ),
        migrations.AlterUniqueTogether(
            name='studentadditionalhead',
            unique_together={('stu_id', 'additional_head', 'month', 'session')},
        ),
    ]
