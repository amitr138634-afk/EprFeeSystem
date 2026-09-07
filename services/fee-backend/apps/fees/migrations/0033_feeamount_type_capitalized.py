# Hand-written (see 0026-0032's docstrings re: unrelated pre-existing drift
# blocking the autodetector project-wide).
#
# FeeAmount.type now stores 'OLD'/'NEW' (upper-case) instead of 'old'/'new',
# per explicit user instruction. Table confirmed empty before writing this
# migration, so this is a choices-only AlterField with no data to convert.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0032_feeamount_wide_restructure'),
    ]

    operations = [
        migrations.AlterField(
            model_name='feeamount',
            name='type',
            field=models.CharField(choices=[('OLD', 'OLD'), ('NEW', 'NEW')], max_length=10),
        ),
    ]
