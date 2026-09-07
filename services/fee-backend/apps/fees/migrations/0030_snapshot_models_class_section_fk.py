# Hand-written (see 0026-0029's docstrings re: unrelated pre-existing drift
# blocking the autodetector project-wide).
#
# Scope expansion: FeeReceipt, AdmitCard, IDCard, UniformSale,
# DiscountApprovalRequest were originally left as plain class_name/section
# text fields (historical/audit snapshots — see the reasoning removed from
# FeeReceipt's docstring in this same change). Per explicit instruction,
# these are now converted to real class_id/sec_id FKs for consistency across
# every table, same as the rest of the fees panel. All 5 tables were part of
# the fees-panel data wipe (confirmed 0 rows immediately before writing this
# migration) — RemoveField+AddField is safe, no data to lose or backfill.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0029_class_id_fk_session_rename'),
        ('masters', '0025_student_class_section_fk'),
    ]

    operations = [
        # --- FeeReceipt ---
        migrations.RemoveField(model_name='feereceipt', name='class_name'),
        migrations.RemoveField(model_name='feereceipt', name='section_name'),
        migrations.AddField(
            model_name='feereceipt', name='class_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='fee_receipts', to='masters.classmaster'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='feereceipt', name='sec_id',
            field=models.ForeignKey(default=1, on_delete=django.db.models.deletion.PROTECT, related_name='fee_receipts', to='masters.sectionmaster'),
            preserve_default=False,
        ),

        # --- AdmitCard ---
        migrations.RemoveField(model_name='admitcard', name='class_name'),
        migrations.RemoveField(model_name='admitcard', name='section'),
        migrations.AddField(
            model_name='admitcard', name='class_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='admit_cards', to='masters.classmaster'),
        ),
        migrations.AddField(
            model_name='admitcard', name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='admit_cards', to='masters.sectionmaster'),
        ),

        # --- IDCard ---
        migrations.RemoveField(model_name='idcard', name='class_name'),
        migrations.RemoveField(model_name='idcard', name='section'),
        migrations.AddField(
            model_name='idcard', name='class_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='id_cards', to='masters.classmaster'),
        ),
        migrations.AddField(
            model_name='idcard', name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='id_cards', to='masters.sectionmaster'),
        ),

        # --- UniformSale ---
        migrations.RemoveField(model_name='uniformsale', name='class_name'),
        migrations.RemoveField(model_name='uniformsale', name='section'),
        migrations.AddField(
            model_name='uniformsale', name='class_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='uniform_sales', to='masters.classmaster'),
        ),
        migrations.AddField(
            model_name='uniformsale', name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='uniform_sales', to='masters.sectionmaster'),
        ),

        # --- DiscountApprovalRequest ---
        migrations.RemoveField(model_name='discountapprovalrequest', name='class_name'),
        migrations.RemoveField(model_name='discountapprovalrequest', name='section'),
        migrations.AddField(
            model_name='discountapprovalrequest', name='class_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='discount_approval_requests', to='masters.classmaster'),
        ),
        migrations.AddField(
            model_name='discountapprovalrequest', name='sec_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='discount_approval_requests', to='masters.sectionmaster'),
        ),
    ]
