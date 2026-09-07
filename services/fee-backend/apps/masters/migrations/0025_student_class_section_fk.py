# Hand-written (see apps/fees/migrations/0026's docstring re: unrelated
# pre-existing drift on StudentFeeDetail's month fields blocking the
# autodetector project-wide, not just for this app).
#
# Student.class_name/section (plain CharFields that duck-typed as "either a
# ClassMaster/SectionMaster id-as-string, or legacy display text" — see
# apps/fees/views.py's old get_class_master_for_student helper, removed in
# this same change) become real class_id/sec_id foreign keys. Safe as a
# straight RemoveField+AddField because the students table was emptied
# first (fees-panel data wipe, same change) — no existing rows to migrate.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0024_rename_portal_credentials'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='student',
            name='class_name',
        ),
        migrations.RemoveField(
            model_name='student',
            name='section',
        ),
        migrations.AddField(
            model_name='student',
            name='class_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='students', to='masters.classmaster'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='student',
            name='sec_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='students', to='masters.sectionmaster'),
            preserve_default=False,
        ),
    ]
