# Hand-written (see 0025's docstring and apps/fees/0026-0033's docstrings
# re: unrelated pre-existing drift blocking the autodetector project-wide).
#
# Student.house/.blood_group -> real FKs (HouseMaster/BloodGroupMaster),
# Student.status removed entirely (is_shown/tc_issue now fully cover it,
# per explicit user instruction). Table confirmed empty before writing
# this migration, so no data migration is needed.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0025_student_class_section_fk'),
    ]

    operations = [
        migrations.RemoveField(model_name='student', name='status'),
        migrations.RemoveField(model_name='student', name='house'),
        migrations.RemoveField(model_name='student', name='blood_group'),
        migrations.AddField(
            model_name='student', name='house',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='students', to='masters.housemaster'),
        ),
        migrations.AddField(
            model_name='student', name='blood_group',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='students', to='masters.bloodgroupmaster'),
        ),
        migrations.AlterField(
            model_name='student', name='tc_issue',
            field=models.CharField(blank=True, default='NO', max_length=5),
        ),
        migrations.AlterField(
            model_name='student', name='is_shown',
            field=models.CharField(blank=True, default='YES', max_length=5),
        ),
    ]
