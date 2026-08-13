# Hand-written (see 0027's docstring re: unrelated pre-existing migration
# drift blocking the autodetector for this app).
#
# 0027 added blank=True to FeeAmount.session, but that alone doesn't make the
# field optional on create: session is part of unique_together below, and
# DRF's ModelSerializer unconditionally forces required=True on any field in
# a unique_together set unless the model field also has a default (see
# rest_framework.serializers.ModelSerializer.get_uniqueness_extra_kwargs).
# Confirmed live: POST /api/fees/amounts/ without `session` still 400'd
# ("This field is required") after 0027 alone. Adding default='' closes it.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0027_fee_amount_session_blank'),
    ]

    operations = [
        migrations.AlterField(
            model_name='feeamount',
            name='session',
            field=models.CharField(blank=True, default='', max_length=20),
        ),
    ]
