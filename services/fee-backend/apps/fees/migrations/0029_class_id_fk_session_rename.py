# Hand-written (see 0026/0027/0028's docstrings re: unrelated pre-existing
# drift on StudentFeeDetail's month fields blocking the autodetector
# project-wide).
#
# Two changes bundled together (both part of the same fees-panel naming
# cleanup):
#
# 1. session_year -> session on FeeStructure, StudentFeeDiscount, FeeReceipt,
#    AdditionalFee, BookSet. Plain CharField renames, RenameField preserves
#    the (untouched, non-wiped) data on FeeStructure/BookSet/AdditionalFee.
#
# 2. class_id (previously a plain IntegerField that informally held a
#    ClassMaster id, same ambiguity as the old Student.class_name) becomes a
#    real ForeignKey on FeeStructure, AdditionalFee, BookSet, AdmissionQuery.
#    Verified beforehand: every existing class_id value in fee_structures,
#    book_sets, additional_fees already matches a real ClassMaster.id (direct
#    DB query), so this AlterField is safe even though these three tables
#    were NOT part of the fees-panel data wipe (they're config/catalog
#    tables, not transactional). FeeStructure.section_id -> sec_id (real FK,
#    renamed to match the sec_id convention) — every existing row has
#    section_id=NULL, so this is a straightforward nullable FK add.
#    AdmissionQuery.class_name (redundant denormalized copy) is dropped;
#    AdmissionQuery was part of the data wipe (0 rows), so no data concern.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0028_fee_amount_session_default'),
        ('masters', '0025_student_class_section_fk'),
    ]

    operations = [
        # --- session_year -> session ---
        migrations.RenameField(model_name='feestructure', old_name='session_year', new_name='session'),
        migrations.RenameField(model_name='studentfeediscount', old_name='session_year', new_name='session'),
        migrations.RenameField(model_name='feereceipt', old_name='session_year', new_name='session'),
        migrations.RenameField(model_name='additionalfee', old_name='session_year', new_name='session'),
        migrations.RenameField(model_name='bookset', old_name='session_year', new_name='session'),

        # --- FeeStructure: class_id -> FK, drop class_name, section_id -> sec_id FK ---
        migrations.RemoveField(model_name='feestructure', name='class_name'),
        migrations.AlterField(
            model_name='feestructure',
            name='class_id',
            field=models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='fee_structures', to='masters.classmaster'),
        ),
        migrations.RemoveField(model_name='feestructure', name='section_id'),
        migrations.AddField(
            model_name='feestructure',
            name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='fee_structures', to='masters.sectionmaster'),
        ),

        # --- AdditionalFee: class_id -> FK (nullable, matches original) ---
        migrations.AlterField(
            model_name='additionalfee',
            name='class_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='additional_fees', to='masters.classmaster'),
        ),

        # --- BookSet: class_id -> FK, drop class_name ---
        migrations.RemoveField(model_name='bookset', name='class_name'),
        migrations.AlterField(
            model_name='bookset',
            name='class_id',
            field=models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='book_sets', to='masters.classmaster'),
        ),

        # --- AdmissionQuery: class_id -> FK, drop class_name ---
        migrations.RemoveField(model_name='admissionquery', name='class_name'),
        migrations.AlterField(
            model_name='admissionquery',
            name='class_id',
            field=models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='admission_queries', to='masters.classmaster'),
        ),
    ]
