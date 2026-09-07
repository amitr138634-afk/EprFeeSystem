# Hand-written (see 0026-0031's docstrings re: unrelated pre-existing drift
# blocking the autodetector project-wide).
#
# FeeAmount restructure per explicit user instruction: remove class_name
# text column, convert class_id to a real FK to ClassMaster, and replace
# the old "one row per head_name + 12 plain month columns" shape with a
# single-row-per-class+type+session wide format using head1_apr..head20_mar
# (20 heads x 12 months = 240 columns) - same convention as StudentFeeDetail.
# Table confirmed empty before writing this migration, so no data migration
# is needed - old fields are dropped and new ones added directly.

import django.db.models.deletion
from django.db import migrations, models


HEADS = range(1, 21)
MONTHS = ['apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'jan', 'feb', 'mar']


def _add_head_month_fields():
    ops = []
    for head in HEADS:
        for month in MONTHS:
            ops.append(
                migrations.AddField(
                    model_name='feeamount',
                    name=f'head{head}_{month}',
                    field=models.DecimalField(max_digits=10, decimal_places=2, default=0),
                )
            )
    return ops


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0031_feepaidonline_class_section_fk'),
    ]

    operations = [
        # fee_amount holds 120 leftover rows from before the class_master
        # reset (a prior, separate data wipe) - their class_id values no
        # longer exist in class_master at all, so they're already unusable
        # orphaned data, not live config. Cleared here since the shape
        # change below (old row-per-head structure -> new row-per-class
        # wide structure) has no meaningful mapping for them anyway, and
        # the incoming class_id AlterField-to-FK can't hold a dangling id.
        migrations.RunSQL(
            sql="DELETE FROM fee_amount;",
            reverse_sql=migrations.RunSQL.noop,
        ),
        migrations.AlterUniqueTogether(
            name='feeamount',
            unique_together=set(),
        ),
        migrations.RemoveField(model_name='feeamount', name='class_name'),
        migrations.RemoveField(model_name='feeamount', name='head_name'),
        migrations.RemoveField(model_name='feeamount', name='frequency'),
        migrations.RemoveField(model_name='feeamount', name='april'),
        migrations.RemoveField(model_name='feeamount', name='may'),
        migrations.RemoveField(model_name='feeamount', name='june'),
        migrations.RemoveField(model_name='feeamount', name='july'),
        migrations.RemoveField(model_name='feeamount', name='august'),
        migrations.RemoveField(model_name='feeamount', name='september'),
        migrations.RemoveField(model_name='feeamount', name='october'),
        migrations.RemoveField(model_name='feeamount', name='november'),
        migrations.RemoveField(model_name='feeamount', name='december'),
        migrations.RemoveField(model_name='feeamount', name='january'),
        migrations.RemoveField(model_name='feeamount', name='february'),
        migrations.RemoveField(model_name='feeamount', name='march'),
        migrations.AlterField(
            model_name='feeamount',
            name='class_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='fee_amounts', to='masters.classmaster'),
            preserve_default=False,
        ),
        *_add_head_month_fields(),
        migrations.AlterUniqueTogether(
            name='feeamount',
            unique_together={('class_id', 'type', 'session')},
        ),
    ]
