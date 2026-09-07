# Hand-written (see apps/fees's 0026-0033 docstrings re: unrelated
# pre-existing drift blocking the autodetector project-wide).
#
# StudentTransport removed entirely per explicit user instruction — a
# student's transport assignment now lives on fees.StudentFeeDetail
# (is_transport/route/bus_stop fields) instead of this separate table.
# Table confirmed empty before writing this migration.

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('transport', '0008_studenttransport_session_rename'),
    ]

    operations = [
        migrations.DeleteModel(name='StudentTransport'),
    ]
