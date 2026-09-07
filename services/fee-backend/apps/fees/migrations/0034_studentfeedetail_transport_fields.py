# Hand-written (see 0026-0033's docstrings re: unrelated pre-existing drift
# blocking the autodetector project-wide).
#
# StudentFeeDetail gains is_transport/route/bus_stop — replaces the old
# standalone transport.StudentTransport table (deleted in transport's
# 0009_delete_studenttransport, a dependency here since route/bus_stop FK
# into that app). Table confirmed empty before writing this migration.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0033_feeamount_type_capitalized'),
        ('transport', '0009_delete_studenttransport'),
    ]

    operations = [
        migrations.AddField(
            model_name='studentfeedetail', name='is_transport',
            field=models.CharField(blank=True, default='NO', max_length=5),
        ),
        migrations.AddField(
            model_name='studentfeedetail', name='route',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='fee_details', to='transport.route'),
        ),
        migrations.AddField(
            model_name='studentfeedetail', name='bus_stop',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='fee_details', to='transport.stop'),
        ),
    ]
