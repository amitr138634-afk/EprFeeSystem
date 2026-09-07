# Hand-written (see 0026-0035's docstrings re: unrelated pre-existing drift
# blocking the autodetector project-wide).
#
# StudentFeeHeadMonthDiscount.head_number (int, 1-20 or -1 for Transport)
# renamed to head_name (str: 'head1'..'head20', or 'transport') per explicit
# user instruction, matching StudentFeeDetail/FeeAmount's head{N} column-key
# convention. This table has live data (real discounts already applied), so
# values are converted in place rather than wiped.

from django.db import migrations, models


def forwards(apps, schema_editor):
    Discount = apps.get_model('fees', 'StudentFeeHeadMonthDiscount')
    for row in Discount.objects.all():
        row.head_name = 'transport' if row.head_number == -1 else f'head{row.head_number}'
        row.save(update_fields=['head_name'])


def backwards(apps, schema_editor):
    Discount = apps.get_model('fees', 'StudentFeeHeadMonthDiscount')
    for row in Discount.objects.all():
        row.head_number = -1 if row.head_name == 'transport' else int(row.head_name.replace('head', ''))
        row.save(update_fields=['head_number'])


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0035_studentfeedetail_vehicle'),
    ]

    operations = [
        migrations.AlterUniqueTogether(
            name='studentfeeheadmonthdiscount',
            unique_together=set(),
        ),
        migrations.AddField(
            model_name='studentfeeheadmonthdiscount',
            name='head_name',
            field=models.CharField(max_length=20, default=''),
            preserve_default=False,
        ),
        migrations.RunPython(forwards, backwards),
        migrations.RemoveField(
            model_name='studentfeeheadmonthdiscount',
            name='head_number',
        ),
        migrations.AlterUniqueTogether(
            name='studentfeeheadmonthdiscount',
            unique_together={('stu_id', 'head_name', 'month', 'session')},
        ),
    ]
