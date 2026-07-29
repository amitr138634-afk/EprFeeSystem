"""Make Class Master and Class Section Master session-independent.

- Relax the ``session`` columns (kept for backward compat, now optional/unused).
- Deduplicate existing rows: one ClassMaster per class name (re-pointing any
  class-section mappings to the survivor), one ClassSectionMaster per
  (class, section).
- Switch the class-section uniqueness from (class, section, session) to
  (class, section).
"""
from django.db import migrations, models


def dedup(apps, schema_editor):
    db = schema_editor.connection.alias
    ClassMaster = apps.get_model('masters', 'ClassMaster')
    ClassSectionMaster = apps.get_model('masters', 'ClassSectionMaster')

    # 1) Collapse duplicate classes (case-insensitive) onto the lowest id.
    seen = {}
    for cm in ClassMaster.objects.using(db).all().order_by('id'):
        key = (cm.class_name or '').strip().lower()
        if key in seen:
            keeper_id = seen[key]
            ClassSectionMaster.objects.using(db).filter(class_master_id=cm.id).update(class_master_id=keeper_id)
            cm.delete()
        else:
            seen[key] = cm.id

    # 2) Collapse duplicate class-section mappings onto the lowest id.
    seen_map = set()
    for csm in ClassSectionMaster.objects.using(db).all().order_by('id'):
        key = (csm.class_master_id, csm.section_master_id)
        if key in seen_map:
            csm.delete()
        else:
            seen_map.add(key)


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0013_student_house_blood_group'),
    ]

    operations = [
        migrations.AlterField(
            model_name='classmaster',
            name='session',
            field=models.CharField(blank=True, default='', max_length=20),
        ),
        migrations.AlterField(
            model_name='classsectionmaster',
            name='session',
            field=models.CharField(blank=True, default='', max_length=20),
        ),
        # Drop the old (class, section, session) constraint before deduping so
        # the dedup can freely delete rows, then add the new one.
        migrations.AlterUniqueTogether(
            name='classsectionmaster',
            unique_together=set(),
        ),
        migrations.RunPython(dedup, migrations.RunPython.noop),
        migrations.AlterUniqueTogether(
            name='classsectionmaster',
            unique_together={('class_master', 'section_master')},
        ),
    ]
