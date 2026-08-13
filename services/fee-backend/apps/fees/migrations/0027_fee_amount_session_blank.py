# Hand-written: FeeAmount.session -> blank=True.
# makemigrations' autodetector can't run for this app right now — it hits
# pre-existing, unrelated drift on StudentFeeDetail's month fields (proposes
# spurious renames of april/may/june/... to head1_apr) and aborts before it
# ever reaches this change. This migration only alters FeeAmount.session; it
# does not touch StudentFeeDetail or any other table.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0026_daily_expense_module'),
    ]

    operations = [
        migrations.AlterField(
            model_name='feeamount',
            name='session',
            field=models.CharField(blank=True, max_length=20),
        ),
    ]
