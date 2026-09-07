# Hand-written for consistency with the same approach used in apps/fees/
# apps/masters this change — ShortLeave/HalfDayRecord/HalfDayRequest's
# class_name/section_name text fields become real class_id/sec_id FKs to
# ClassMaster/SectionMaster. All 3 tables confirmed empty (fees-panel data
# wipe) immediately before writing this migration.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('frontdesk', '0006_halfdayrequest_pickup_fields'),
        ('masters', '0025_student_class_section_fk'),
    ]

    operations = [
        # --- ShortLeave ---
        migrations.RemoveField(model_name='shortleave', name='class_name'),
        migrations.RemoveField(model_name='shortleave', name='section_name'),
        migrations.AddField(
            model_name='shortleave', name='class_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='short_leaves', to='masters.classmaster'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='shortleave', name='sec_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='short_leaves', to='masters.sectionmaster'),
            preserve_default=False,
        ),

        # --- HalfDayRecord ---
        migrations.RemoveField(model_name='halfdayrecord', name='class_name'),
        migrations.RemoveField(model_name='halfdayrecord', name='section_name'),
        migrations.AddField(
            model_name='halfdayrecord', name='class_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='half_day_records', to='masters.classmaster'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='halfdayrecord', name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='half_day_records', to='masters.sectionmaster'),
        ),

        # --- HalfDayRequest ---
        migrations.RemoveField(model_name='halfdayrequest', name='class_name'),
        migrations.RemoveField(model_name='halfdayrequest', name='section_name'),
        migrations.AddField(
            model_name='halfdayrequest', name='class_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='half_day_requests', to='masters.classmaster'),
        ),
        migrations.AddField(
            model_name='halfdayrequest', name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='half_day_requests', to='masters.sectionmaster'),
        ),
    ]
