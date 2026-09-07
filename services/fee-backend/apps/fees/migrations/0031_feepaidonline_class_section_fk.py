# Hand-written (see 0026-0030's docstrings re: unrelated pre-existing drift
# blocking the autodetector project-wide).
#
# FeePaidOnline was missed in 0030's sweep — same class_name/section ->
# class_id/sec_id FK conversion, same reasoning. Table confirmed empty
# (fees-panel data wipe) before writing this migration.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0030_snapshot_models_class_section_fk'),
    ]

    operations = [
        migrations.RemoveField(model_name='feepaidonline', name='class_name'),
        migrations.RemoveField(model_name='feepaidonline', name='section'),
        migrations.AddField(
            model_name='feepaidonline', name='class_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='fee_paid_online', to='masters.classmaster'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='feepaidonline', name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='fee_paid_online', to='masters.sectionmaster'),
        ),
    ]
