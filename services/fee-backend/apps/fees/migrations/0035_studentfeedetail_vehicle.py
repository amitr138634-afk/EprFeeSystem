# Hand-written (see 0026-0034's docstrings re: unrelated pre-existing drift
# blocking the autodetector project-wide).
#
# StudentFeeDetail gains a `vehicle` FK alongside the existing route/bus_stop
# — per explicit user instruction, bus/stop/route should each be their own
# column rather than bus_no only being derivable via route.vehicle.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0034_studentfeedetail_transport_fields'),
        ('transport', '0009_delete_studenttransport'),
    ]

    operations = [
        migrations.AddField(
            model_name='studentfeedetail',
            name='vehicle',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='fee_details', to='transport.vehicle'),
        ),
    ]
