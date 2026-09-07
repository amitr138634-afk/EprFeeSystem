from django.db import models
from django.utils import timezone


class FeeAmount(models.Model):
    # Stored value is upper-case ('OLD'/'NEW'), unlike Student.type/
    # AdmissionQuery.type which stay lowercase ('old'/'new') — every place
    # that filters/creates a FeeAmount row from one of those normalizes the
    # value to this table's convention first (see normalize_fee_type() in
    # apps/fees/views.py).
    TYPE_CHOICES = [
        ('OLD', 'OLD'),
        ('NEW', 'NEW'),
    ]

    # id auto-increment by default
    # One row per class+type+session. class_id/sec_id are real FKs — no more
    # class_name text column. Columns: head1_apr to head20_mar (20 heads ×
    # 12 months = 240 fee columns), same convention as StudentFeeDetail.
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='fee_amounts')
    type = models.CharField(max_length=10, choices=TYPE_CHOICES)
    # blank=True, default='': not user-entered — SessionScopedMixin.perform_create
    # injects the active session server-side (see FeeAmountListCreateView).
    # Needs BOTH: session is part of unique_together below, and DRF's
    # ModelSerializer unconditionally forces required=True on any field in a
    # unique_together set unless the model field also has a default — blank=True
    # alone (which is enough for FeeHead.session, a plain unique=True field) is
    # not enough here, since unique_together goes through a different code path.
    session = models.CharField(max_length=20, blank=True, default='')

    # Head 1 - Months (April to March)
    head1_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 2 - Months (April to March)
    head2_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 3 - Months (April to March)
    head3_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 4 - Months (April to March)
    head4_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 5 - Months (April to March)
    head5_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 6 - Months (April to March)
    head6_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 7 - Months (April to March)
    head7_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 8 - Months (April to March)
    head8_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 9 - Months (April to March)
    head9_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 10 - Months (April to March)
    head10_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 11 - Months (April to March)
    head11_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 12 - Months (April to March)
    head12_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 13 - Months (April to March)
    head13_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 14 - Months (April to March)
    head14_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 15 - Months (April to March)
    head15_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 16 - Months (April to March)
    head16_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 17 - Months (April to March)
    head17_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 18 - Months (April to March)
    head18_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 19 - Months (April to March)
    head19_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 20 - Months (April to March)
    head20_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'fee_amount'
        unique_together = ['class_id', 'type', 'session']

    def __str__(self):
        return f'{self.class_id_id} - {self.type} ({self.session})'


class FeeHead(models.Model):
    # id auto-increment by default
    # Session is injected from the active session (see SessionScopedMixin); no hardcoded default.
    # unique: one Fee Heads configuration per session — re-saving must go through edit, not create.
    session = models.CharField(max_length=20, blank=True, unique=True)
    head1 = models.CharField(max_length=100, blank=True, null=True)
    head2 = models.CharField(max_length=100, blank=True, null=True)
    head3 = models.CharField(max_length=100, blank=True, null=True)
    head4 = models.CharField(max_length=100, blank=True, null=True)
    head5 = models.CharField(max_length=100, blank=True, null=True)
    head6 = models.CharField(max_length=100, blank=True, null=True)
    head7 = models.CharField(max_length=100, blank=True, null=True)
    head8 = models.CharField(max_length=100, blank=True, null=True)
    head9 = models.CharField(max_length=100, blank=True, null=True)
    head10 = models.CharField(max_length=100, blank=True, null=True)
    head11 = models.CharField(max_length=100, blank=True, null=True)
    head12 = models.CharField(max_length=100, blank=True, null=True)
    head13 = models.CharField(max_length=100, blank=True, null=True)
    head14 = models.CharField(max_length=100, blank=True, null=True)
    head15 = models.CharField(max_length=100, blank=True, null=True)
    head16 = models.CharField(max_length=100, blank=True, null=True)
    head17 = models.CharField(max_length=100, blank=True, null=True)
    head18 = models.CharField(max_length=100, blank=True, null=True)
    head19 = models.CharField(max_length=100, blank=True, null=True)
    head20 = models.CharField(max_length=100, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'fee_heads'

    def __str__(self):
        return f'Fee Heads - Session {self.session}'


class FeeStructure(models.Model):
    FREQUENCY_CHOICES = [
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
        ('half_yearly', 'Half Yearly'),
        ('annually', 'Annually'),
        ('one_time', 'One Time'),
    ]

    fee_head = models.ForeignKey(FeeHead, on_delete=models.CASCADE, related_name='structures')
    # class_id/sec_id are real FKs now — class_name (a denormalized copy of the
    # class's display name) is gone; resolve display text via class_id.class_name.
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='fee_structures')
    sec_id = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='fee_structures', null=True, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    frequency = models.CharField(max_length=15, choices=FREQUENCY_CHOICES, default='monthly')
    session = models.CharField(max_length=10)
    due_date = models.IntegerField(default=10, help_text="Day of month by which fee is due")
    late_fine_per_day = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'fee_structures'

    def __str__(self):
        return f'{self.fee_head.name} - Class {self.class_id.class_name}'


class DiscountHead(models.Model):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20, unique=True)
    discount_type = models.CharField(max_length=10, choices=[('percent', 'Percent'), ('amount', 'Amount')], default='percent')
    value = models.DecimalField(max_digits=5, decimal_places=2)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'discount_heads'


class StudentFeeDiscount(models.Model):
    student_id = models.IntegerField()
    discount_head = models.ForeignKey(DiscountHead, on_delete=models.CASCADE)
    fee_head = models.ForeignKey(FeeHead, on_delete=models.CASCADE, null=True, blank=True)
    session = models.CharField(max_length=10)
    remarks = models.CharField(max_length=200, blank=True)
    approved_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'student_fee_discounts'


class StudentFeeHeadMonthDiscount(models.Model):
    """Per-student, per-fee-head, per-month discount amount — granular
    override used by both the standalone Apply Discount action and the
    optional discount field inside the Pay Fee flow (same store, so either
    entry point produces a permanent record)."""
    MONTH_CHOICES = [
        ('apr', 'April'), ('may', 'May'), ('jun', 'June'), ('jul', 'July'),
        ('aug', 'August'), ('sep', 'September'), ('oct', 'October'),
        ('nov', 'November'), ('dec', 'December'), ('jan', 'January'),
        ('feb', 'February'), ('mar', 'March'),
    ]

    stu_id = models.IntegerField()  # References students.id (Student table PK)
    head_name = models.CharField(max_length=20)  # 'head1'..'head20' (StudentFeeDetail's head{N}_{month}), or 'transport' (tp_{month})
    month = models.CharField(max_length=3, choices=MONTH_CHOICES)
    actual_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)  # due amount this discount was computed against, at save time
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    session = models.CharField(max_length=20)
    remarks = models.CharField(max_length=200, blank=True)
    category_name = models.CharField(max_length=100, blank=True)  # set when applied via a Discount Category; blank = manual/"Random"
    created_by = models.IntegerField(null=True, blank=True)  # user id who applied the discount
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_fee_head_month_discounts'
        unique_together = ['stu_id', 'head_name', 'month', 'session']

    def __str__(self):
        return f'Student {self.stu_id} - {self.head_name} - {self.month} - ₹{self.discount_amount}'


class FeeReceipt(models.Model):
    PAYMENT_MODE_CHOICES = [
        ('cash', 'Cash'),
        ('cheque', 'Cheque'),
        ('online', 'Online/NEFT/RTGS'),
        ('upi', 'UPI'),
        ('card', 'Card'),
        ('dd', 'Demand Draft'),
    ]
    STATUS_CHOICES = [
        ('paid', 'Paid'),
        ('pending', 'Pending'),
        ('cancelled', 'Cancelled'),
        ('bounced', 'Cheque Bounced'),
    ]

    receipt_no = models.CharField(max_length=20, unique=True)
    student_id = models.IntegerField()
    student_name = models.CharField(max_length=200)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='fee_receipts')
    sec_id = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='fee_receipts')
    admission_no = models.CharField(max_length=20)
    session = models.CharField(max_length=10)
    payment_date = models.DateField(default=timezone.now)
    payment_mode = models.CharField(max_length=10, choices=PAYMENT_MODE_CHOICES, default='cash')
    cheque_no = models.CharField(max_length=20, blank=True)
    cheque_date = models.DateField(null=True, blank=True)
    bank_name = models.CharField(max_length=100, blank=True)
    transaction_id = models.CharField(max_length=50, blank=True)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    late_fine = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    net_amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='paid')
    remarks = models.CharField(max_length=200, blank=True)
    collected_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'fee_receipts'
        ordering = ['-payment_date', '-id']

    def __str__(self):
        return f'Receipt #{self.receipt_no} - {self.student_name}'


class FeeReceiptItem(models.Model):
    receipt = models.ForeignKey(FeeReceipt, on_delete=models.CASCADE, related_name='items')
    fee_head = models.ForeignKey(FeeHead, on_delete=models.CASCADE)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    net_amount = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        db_table = 'fee_receipt_items'


class AdditionalFee(models.Model):
    """The 'Additional Head' master — a shared catalog of extra fee head
    names (Lab Fee, Activity Fee, Library Fee, ...) with a default amount.
    Also the name-suggestion source for Define Head (FeeHead.head1..head20)
    so the same head name isn't typed twice in two places."""
    name = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    session = models.CharField(max_length=10)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='additional_fees', null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'additional_fees'


class StudentAdditionalHead(models.Model):
    """An Additional Head (from the AdditionalFee master) assigned to one
    student for a specific month — one row per (student, head, month).
    `amount` is snapshotted from the master at assignment time so later
    price changes on the master don't retroactively rewrite history.
    Tracked/displayed on the student profile; not yet wired into Pay Fee
    collection (StudentFeeDetail/FeePaid), which is the regular class-driven
    billing engine keyed by positional head_number 1-20 — these are a
    separate, ad-hoc addition on top of that."""
    MONTH_CHOICES = [
        ('apr', 'April'), ('may', 'May'), ('jun', 'June'), ('jul', 'July'),
        ('aug', 'August'), ('sep', 'September'), ('oct', 'October'),
        ('nov', 'November'), ('dec', 'December'), ('jan', 'January'),
        ('feb', 'February'), ('mar', 'March'),
    ]

    stu_id = models.IntegerField(db_index=True)
    additional_head = models.ForeignKey(AdditionalFee, on_delete=models.CASCADE, related_name='assignments')
    month = models.CharField(max_length=3, choices=MONTH_CHOICES)
    session = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    assigned_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'student_additional_heads'
        unique_together = ['stu_id', 'additional_head', 'month', 'session']
        ordering = ['-created_at']

    def __str__(self):
        return f'Student {self.stu_id} - {self.additional_head_id} - {self.month}'


class AdmitCard(models.Model):
    """One row per student each time the Admit Card wizard's Generate button
    is used — persists what was generated so it can be looked up later (e.g.
    shown to the student/teacher) instead of only living in the browser's
    sessionStorage for the print view.
    stu_id references students.id — plain int, not a FK, same convention as
    FeePaid/StudentFeeDetail/StudentAdditionalHead (Student lives in the
    masters app on the same tenant DB, not a Django relation across apps)."""
    stu_id = models.IntegerField(db_index=True)
    admission_no = models.CharField(max_length=20, blank=True)
    student_name = models.CharField(max_length=200, blank=True)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='admit_cards', null=True, blank=True)
    sec_id = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='admit_cards', null=True, blank=True)
    session = models.CharField(max_length=20, blank=True)
    test_name = models.CharField(max_length=100, blank=True)
    datesheet = models.JSONField(default=list, blank=True)  # [{subject, exam_date, syllabus}]
    generated_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'admit_cards'
        ordering = ['-created_at']

    def __str__(self):
        return f'Admit Card - Student {self.stu_id} - {self.test_name}'


class IDCard(models.Model):
    """One row per student marking that an ID card has been generated for
    them — created/refreshed when staff use the ID Card wizard's Print
    button (was previously sessionStorage-only, never persisted; see
    IDCardGenerateView). One card per (student, session): re-generating
    just refreshes created_at rather than piling up duplicate rows, since
    unlike AdmitCard there's no per-test dimension here.

    Deliberately stores only identity/lookup fields — photo, DOB, blood
    group, parent contact, transport route are all read live from
    Student/StudentTransport at display time (see MyIDCardsView), so this
    table never goes stale if that data is edited later.

    stu_id references students.id — plain int, not a FK, same convention as
    AdmitCard/FeePaid/StudentFeeDetail."""
    stu_id = models.IntegerField(db_index=True)
    admission_no = models.CharField(max_length=20, blank=True)
    student_name = models.CharField(max_length=200, blank=True)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='id_cards', null=True, blank=True)
    sec_id = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='id_cards', null=True, blank=True)
    session = models.CharField(max_length=20, blank=True)
    generated_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'id_cards'
        unique_together = ['stu_id', 'session']
        ordering = ['-created_at']

    def __str__(self):
        return f'ID Card - Student {self.stu_id} - {self.session}'


class DepositFee(models.Model):
    STATUS_CHOICES = [('paid', 'Paid'), ('pending', 'Pending'), ('refunded', 'Refunded')]

    student_id = models.IntegerField()
    student_name = models.CharField(max_length=200)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    deposit_date = models.DateField()
    refund_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='paid')
    remarks = models.CharField(max_length=200, blank=True)
    receipt_no = models.CharField(max_length=20, blank=True)

    class Meta:
        db_table = 'deposit_fees'


class BookSet(models.Model):
    name = models.CharField(max_length=100)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='book_sets')
    session = models.CharField(max_length=10)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'book_sets'


class Book(models.Model):
    title = models.CharField(max_length=200)
    author = models.CharField(max_length=200, blank=True)
    publisher = models.CharField(max_length=200, blank=True)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    book_set = models.ForeignKey(BookSet, on_delete=models.CASCADE, related_name='books', null=True, blank=True)
    stock = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'books'


class BookSale(models.Model):
    student_id = models.IntegerField()
    student_name = models.CharField(max_length=200)
    book_set = models.ForeignKey(BookSet, on_delete=models.CASCADE, null=True, blank=True)
    sale_date = models.DateField(default=timezone.now)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_mode = models.CharField(max_length=10, default='cash')
    receipt_no = models.CharField(max_length=20, unique=True)
    collected_by = models.IntegerField(null=True, blank=True)

    class Meta:
        db_table = 'book_sales'


class UniformItem(models.Model):
    name = models.CharField(max_length=100)
    size = models.CharField(max_length=20, blank=True)
    gender = models.CharField(max_length=1, choices=[('M', 'Male'), ('F', 'Female'), ('U', 'Unisex')], default='U')
    price = models.DecimalField(max_digits=8, decimal_places=2)
    stock = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'uniform_items'


class UniformSale(models.Model):
    PAYMENT_MODE_CHOICES = [
        ('cash', 'Cash'), ('upi', 'UPI'), ('card', 'Card'), ('bank_transfer', 'Bank Transfer'),
    ]
    DISCOUNT_TYPE_CHOICES = [('amount', 'Amount'), ('percent', 'Percent')]
    STATUS_CHOICES = [('completed', 'Completed'), ('cancelled', 'Cancelled')]

    student_id = models.IntegerField()
    student_name = models.CharField(max_length=200)
    admission_no = models.CharField(max_length=20, blank=True)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='uniform_sales', null=True, blank=True)
    sec_id = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='uniform_sales', null=True, blank=True)
    sale_date = models.DateField(default=timezone.now)

    sub_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_type = models.CharField(max_length=10, choices=DISCOUNT_TYPE_CHOICES, default='amount')
    discount_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    gst_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    gst_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)  # grand total (payable)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    due_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    payment_mode = models.CharField(max_length=20, choices=PAYMENT_MODE_CHOICES, default='cash')
    receipt_no = models.CharField(max_length=20, unique=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='completed')
    remarks = models.CharField(max_length=255, blank=True)
    collected_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'uniform_sales'
        ordering = ['-created_at']


class UniformSaleItem(models.Model):
    sale = models.ForeignKey(UniformSale, on_delete=models.CASCADE, related_name='items')
    uniform_item = models.ForeignKey(UniformItem, on_delete=models.CASCADE)
    quantity = models.IntegerField(default=1)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    total_price = models.DecimalField(max_digits=8, decimal_places=2)
    returned_qty = models.IntegerField(default=0)  # how much of `quantity` has already been returned

    class Meta:
        db_table = 'uniform_sale_items'


class UniformReturn(models.Model):
    """A return/refund against a previous UniformSale — full or partial
    (per line-item), tracked separately from the sale so the original
    invoice stays an immutable record. Stock is added back on creation."""
    sale = models.ForeignKey(UniformSale, on_delete=models.CASCADE, related_name='returns')
    return_date = models.DateField(default=timezone.now)
    receipt_no = models.CharField(max_length=20, unique=True)
    refund_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    reason = models.CharField(max_length=255, blank=True)
    processed_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'uniform_returns'
        ordering = ['-created_at']


class UniformReturnItem(models.Model):
    uniform_return = models.ForeignKey(UniformReturn, on_delete=models.CASCADE, related_name='items')
    sale_item = models.ForeignKey(UniformSaleItem, on_delete=models.CASCADE, related_name='return_items')
    quantity = models.IntegerField(default=1)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    refund_amount = models.DecimalField(max_digits=8, decimal_places=2)

    class Meta:
        db_table = 'uniform_return_items'


class AdmissionQuery(models.Model):
    STATUS_CHOICES = [
        ('enquiry', 'Enquiry'),
        ('contacted', 'Contacted'),
        ('visited', 'Visited'),
        ('admitted', 'Admitted'),
        ('rejected', 'Rejected'),
    ]
    
    SOURCE_CHOICES = [
        ('walk_in', 'Walk In'),
        ('phone', 'Phone'),
        ('website', 'Website'),
        ('reference', 'Reference'),
        ('advertisement', 'Advertisement'),
        ('social_media', 'Social Media'),
        ('other', 'Other'),
    ]
    
    GENDER_CHOICES = [
        ('male', 'Male'),
        ('female', 'Female'),
        ('other', 'Other'),
    ]

    # Student Information
    student_name = models.CharField(max_length=200)
    father_name = models.CharField(max_length=200)
    mother_name = models.CharField(max_length=200)
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=10, choices=GENDER_CHOICES)
    
    # Contact Information
    father_email = models.EmailField(blank=True, null=True)
    mother_email = models.EmailField(blank=True, null=True)
    father_mobile = models.CharField(max_length=15)
    mother_mobile = models.CharField(max_length=15, blank=True)
    
    # Admission Details
    session = models.CharField(max_length=20)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='admission_queries')
    type = models.CharField(max_length=10, default='new')  # new/old
    
    # Query Details
    source_of_information = models.CharField(max_length=50, choices=SOURCE_CHOICES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='enquiry')  # Query status
    adm_status = models.CharField(max_length=20, default='enquiry')  # Admission status: enquiry, registered, admitted, etc.
    remarks = models.TextField(blank=True)
    
    # Timestamps
    query_date = models.DateTimeField(auto_now_add=True)
    follow_up_date = models.DateField(null=True, blank=True)
    created_by = models.IntegerField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'admission_queries'
        ordering = ['-query_date']

    def __str__(self):
        return f'{self.student_name} - {self.class_id.class_name} ({self.session})'


class FeePaid(models.Model):
    """General fee-payment ledger. For type=EXTRA (registration fee, paid
    before a student record exists), stu_id holds the admission_query's id
    and the flat amount goes in `amount`. Other types use head1..head20 for
    per-head amounts and stu_id holds the real student id."""
    TYPE_CHOICES = [
        ('EXTRA', 'Extra/Registration'),
        ('REGULAR', 'Regular Fee'),
    ]
    PAYMENT_MODE_CHOICES = [
        ('cash', 'Cash'),
        ('upi', 'UPI'),
        ('paytm', 'Paytm'),
        ('online', 'Online'),
        ('cheque', 'Cheque'),
        ('card', 'Card'),
    ]

    stu_id = models.IntegerField()
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='EXTRA')
    session = models.CharField(max_length=20)
    month = models.CharField(max_length=20, blank=True, null=True)

    head1 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head2 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head3 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head4 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head5 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head6 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head7 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head8 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head9 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head10 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head11 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head12 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head13 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head14 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head15 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head16 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head17 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head18 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head19 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head20 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    transport_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)  # Transport (tp_{month}) portion of this payment
    mode = models.CharField(max_length=20, choices=PAYMENT_MODE_CHOICES)
    rec_no = models.CharField(max_length=50, unique=True)
    trans_id = models.CharField(max_length=100, blank=True, null=True)
    date = models.DateField()
    remarks = models.CharField(max_length=255, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'fee_paid'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.stu_id} - {self.type} - ₹{self.amount} ({self.rec_no})'


class FeePaidOnline(models.Model):
    """Razorpay online payment staging table.
    Created when order is initiated; status updated on payment success/failure.
    On success, a corresponding FeePaid row is also created."""
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('success', 'Success'),
        ('failed', 'Failed'),
    ]

    stu_id        = models.IntegerField()
    admission_no  = models.CharField(max_length=50)
    student_name  = models.CharField(max_length=200)
    class_id      = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='fee_paid_online')
    sec_id        = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='fee_paid_online', null=True, blank=True)
    session       = models.CharField(max_length=20)
    month         = models.CharField(max_length=20, blank=True, null=True)

    head1  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head2  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head3  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head4  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head5  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head6  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head7  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head8  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head9  = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head10 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head11 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head12 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head13 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head14 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head15 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head16 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head17 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head18 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head19 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head20 = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    total_amount          = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    # Multi-month payments: {"apr": {"1": 40.0, "2": 60.0}, "may": {"1": 100.0}}.
    # Empty for the legacy single-month path (month/head1..head20 above cover it).
    months_breakdown      = models.JSONField(default=dict, blank=True)
    razorpay_order_id     = models.CharField(max_length=100, unique=True)
    razorpay_payment_id   = models.CharField(max_length=100, blank=True, null=True)
    razorpay_signature    = models.CharField(max_length=256, blank=True, null=True)
    status                = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')
    fee_paid_rec_no       = models.CharField(max_length=50, blank=True, null=True)  # rec_no of the FeePaid row created on success

    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'fee_paid_online'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.admission_no} - ₹{self.total_amount} ({self.status})'


class StudentFeeDetail(models.Model):
    """
    Stores fee structure for each student - ONE ROW PER STUDENT
    Structure: stu_id references students.id
    Columns: head1_apr to head20_mar (20 heads × 12 months = 240 fee columns)
    """
    stu_id = models.IntegerField(unique=True, db_index=True)  # References students.id
    session = models.CharField(max_length=20)
    
    # Head 1 - Months (April to March)
    head1_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head1_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    
    # Head 2 - Months
    head2_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head2_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    
    # Head 3 - Months
    head3_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head3_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    
    # Head 4 - Months
    head4_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head4_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    
    # Head 5 - Months
    head5_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head5_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    
    # Head 6 - Months
    head6_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head6_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 7 - Months
    head7_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head7_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 8 - Months
    head8_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head8_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 9 - Months
    head9_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head9_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 10 - Months
    head10_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head10_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 11 - Months
    head11_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head11_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 12 - Months
    head12_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head12_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 13 - Months
    head13_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head13_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 14 - Months
    head14_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head14_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 15 - Months
    head15_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head15_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 16 - Months
    head16_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head16_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 17 - Months
    head17_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head17_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 18 - Months
    head18_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head18_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 19 - Months
    head19_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head19_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Head 20 - Months
    head20_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    head20_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Transport - Months (dedicated columns, separate from head1-20; populated
    # by Apply Transport from the chosen stop's monthly_fee, independent of
    # whether the class has a 'Transport' fee head configured)
    tp_apr = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_may = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_jun = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_jul = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_aug = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_sep = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_oct = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_nov = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_dec = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_jan = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_feb = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tp_mar = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Transport assignment — replaces the old standalone transport.StudentTransport
    # table (removed); this is now the single place a student's transport
    # assignment lives, alongside the tp_* fee columns above it already populates.
    is_transport = models.CharField(max_length=5, blank=True, default='NO')  # 'YES'/'NO'
    route = models.ForeignKey('transport.Route', on_delete=models.PROTECT, null=True, blank=True, related_name='fee_details')
    bus_stop = models.ForeignKey('transport.Stop', on_delete=models.PROTECT, null=True, blank=True, related_name='fee_details')
    # Denormalized alongside route/bus_stop (not just derived via
    # route.vehicle) so bus/stop/route are each their own column here, per
    # the FK-id convention used everywhere else in this table.
    vehicle = models.ForeignKey('transport.Vehicle', on_delete=models.PROTECT, null=True, blank=True, related_name='fee_details')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_fee_details'
        ordering = ['stu_id']

    def __str__(self):
        return f'Student ID: {self.stu_id} - Session: {self.session}'
    
    @classmethod
    def get_head_field_name(cls, head_number, month_abbr):
        """
        Get field name for a specific head and month
        head_number: 1-20
        month_abbr: 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'jan', 'feb', 'mar'
        Returns: 'head{N}_{month}' e.g., 'head1_apr'
        """
        return f'head{head_number}_{month_abbr}'


class DiscountCategory(models.Model):
    """Configure Discount Heads — a named discount category (e.g. 'Staff
    Ward', 'Sibling Discount') with a per-fee-head rule: each head can have
    its own type (percent/amount) and value. Selecting this category on a
    student's Apply Discount page applies each head's rule (percent of that
    head's due, or a flat amount) across the relevant months — written into
    the existing StudentFeeHeadMonthDiscount store, same as a manual entry.
    """
    TYPE_CHOICES = [('percent', 'Percent'), ('amount', 'Amount')]

    name = models.CharField(max_length=100)
    session = models.CharField(max_length=20, blank=True)
    status = models.BooleanField(default=True)

    head1_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head1_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head2_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head2_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head3_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head3_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head4_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head4_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head5_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head5_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head6_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head6_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head7_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head7_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head8_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head8_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head9_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head9_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head10_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head10_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head11_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head11_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head12_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head12_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head13_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head13_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head14_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head14_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head15_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head15_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head16_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head16_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head17_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head17_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head18_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head18_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head19_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head19_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    head20_type = models.CharField(max_length=10, choices=TYPE_CHOICES, blank=True, null=True)
    head20_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'discount_categories'
        ordering = ['name']

    def __str__(self):
        return f'{self.name} ({self.session})'



# ---------------------------------------------------------------------------
# Unmanaged mirrors of admin-backend staff tables (same tenant DB, school_1).
# managed=False — Django reads/writes the existing tables; no migrations created.
# app_label='fees' (implicit from module) → TenantDatabaseRouter routes to school_1.
# ---------------------------------------------------------------------------

class StaffDepartment(models.Model):
    name = models.CharField(max_length=100)
    status = models.CharField(max_length=10, default='active')

    class Meta:
        managed = False
        db_table = 'departments'

    def __str__(self):
        return self.name


class StaffDesignation(models.Model):
    name = models.CharField(max_length=100)
    status = models.CharField(max_length=10, default='active')

    class Meta:
        managed = False
        db_table = 'designations'

    def __str__(self):
        return self.name


class StaffProxy(models.Model):
    employee_id = models.CharField(max_length=20)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=15)
    staff_type = models.CharField(max_length=15)
    status = models.CharField(max_length=10)
    department = models.ForeignKey(StaffDepartment, on_delete=models.DO_NOTHING, null=True)
    designation = models.ForeignKey(StaffDesignation, on_delete=models.DO_NOTHING, null=True)
    joining_date = models.DateField()
    # Class Teacher assignment (admin-backend's Staff.class_assigned/
    # section_assigned) — same shared `staff` table, just not previously
    # mirrored here. Drives the Teacher App's Defaulter List: which class +
    # section a teacher may see is derived from these, never client-supplied.
    class_assigned = models.ForeignKey('masters.ClassMaster', on_delete=models.DO_NOTHING, null=True, db_column='class_id_id')
    section_assigned = models.ForeignKey('masters.ClassSectionMaster', on_delete=models.DO_NOTHING, null=True, db_column='sec_id_id')
    # Same upload_to as admin-backend's Staff.photo — same shared MEDIA_ROOT,
    # so .url resolves the same way Student.photo already does elsewhere in
    # this file (MyIDCardsView etc.). Used by the Student App's Teachers menu.
    photo = models.ImageField(upload_to='staff_photos/', null=True, blank=True)

    class Meta:
        managed = False
        db_table = 'staff'

    def __str__(self):
        return f'{self.first_name} {self.last_name}'


class StaffSalaryDetailProxy(models.Model):
    staff = models.OneToOneField(StaffProxy, on_delete=models.DO_NOTHING, related_name='salary_detail')
    ctc = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    basic = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    hra = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    ta = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    da = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    actual_salary = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    pf = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    esi = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tds = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    other_deduction = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    net_salary = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    bank_name = models.CharField(max_length=100, blank=True)
    account_no = models.CharField(max_length=20, blank=True)
    ifsc_code = models.CharField(max_length=15, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        managed = False
        db_table = 'staff_salary_details'

    def __str__(self):
        return f'Salary — staff_id={self.staff_id}'


class StaffSalaryMonthly(models.Model):
    """A generated, editable payroll run — one row per (staff, month,
    session). Created by Generate Salary as a SNAPSHOT of that staff's
    StaffSalaryDetailProxy structure at generation time (same "snapshot,
    don't retroactively rewrite" pattern as StudentAdditionalHead.amount —
    later changes to the structure master don't alter already-generated
    months). Editable per employee until finalized; `is_finalized` is set in
    bulk for every row of a (month, session) by Finalize Salary, after which
    editing/regeneration for that month is blocked entirely (enforced in the
    view, not here)."""
    MONTH_CHOICES = [
        ('apr', 'April'), ('may', 'May'), ('jun', 'June'), ('jul', 'July'),
        ('aug', 'August'), ('sep', 'September'), ('oct', 'October'),
        ('nov', 'November'), ('dec', 'December'), ('jan', 'January'),
        ('feb', 'February'), ('mar', 'March'),
    ]

    staff_id = models.IntegerField(db_index=True)
    employee_id = models.CharField(max_length=20, blank=True)
    full_name = models.CharField(max_length=200, blank=True)
    department = models.CharField(max_length=100, blank=True)
    designation = models.CharField(max_length=100, blank=True)

    month = models.CharField(max_length=3, choices=MONTH_CHOICES)
    session = models.CharField(max_length=20)

    basic = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    hra = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    ta = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    da = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    actual_salary = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    pf = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    esi = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tds = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    other_deduction = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    net_salary = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    bank_name = models.CharField(max_length=100, blank=True)
    account_no = models.CharField(max_length=20, blank=True)
    ifsc_code = models.CharField(max_length=15, blank=True)

    is_finalized = models.BooleanField(default=False)
    generated_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'staff_salary_monthly'
        unique_together = ['staff_id', 'month', 'session']
        ordering = ['full_name']

    def __str__(self):
        return f'{self.full_name} — {self.month}/{self.session}'


# ---------------------------------------------------------------------------
# Unmanaged mirrors of admin-backend academics tables (same tenant DB).
# ClassMaster/ClassSectionMaster are NOT mirrored — fee-backend already owns
# those tables for real (apps.masters.models), so TestScheduleProxy FKs
# straight to them.
# ---------------------------------------------------------------------------

class TestMasterProxy(models.Model):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20, blank=True)
    display_order = models.IntegerField(default=0)
    session = models.CharField(max_length=10)

    class Meta:
        managed = False
        db_table = 'tests'
        ordering = ['display_order', 'id']

    def __str__(self):
        return self.name


class TestScheduleProxy(models.Model):
    test = models.ForeignKey(TestMasterProxy, on_delete=models.DO_NOTHING, related_name='schedules')
    class_ref = models.ForeignKey('masters.ClassMaster', on_delete=models.DO_NOTHING)
    section = models.ForeignKey('masters.ClassSectionMaster', on_delete=models.DO_NOTHING)
    session = models.CharField(max_length=10)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'test_schedules'

    def __str__(self):
        return f'{self.test_id} -> section {self.section_id} ({self.session})'


class DateSheetProxy(models.Model):
    """Unmanaged mirror of admin-backend's `date_sheets` table (Date Sheet
    master). Rows are matched by plain text (class_name/section_name/test),
    NOT foreign keys — same convention as the source table in admin-backend,
    since it stores denormalized display strings rather than FK ids.
    section_name blank means the exam date applies to every section."""
    exam_date = models.DateField()
    class_name = models.CharField(max_length=50)
    section_name = models.CharField(max_length=50, blank=True)
    subject = models.CharField(max_length=100)
    test = models.CharField(max_length=100)
    syllabus = models.TextField(blank=True)
    session = models.CharField(max_length=20, blank=True, default='')

    class Meta:
        managed = False
        db_table = 'date_sheets'
        ordering = ['exam_date', 'id']

    def __str__(self):
        return f'{self.subject} - {self.exam_date}'


class DiscountApprovalRequest(models.Model):
    """A batch discount request awaiting school-admin sign-off. Created by
    ApplyDiscountPage's 'Send for Approval' path (the alternative to
    applying directly into StudentFeeHeadMonthDiscount). `rows` holds the
    exact per-head-per-month breakdown the requester reviewed, so approval
    replays precisely what was asked for (re-validated against current dues
    at approve time, not re-derived from scratch)."""
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    stu_id = models.IntegerField()
    student_name = models.CharField(max_length=200, blank=True)
    admission_no = models.CharField(max_length=20, blank=True)
    class_id = models.ForeignKey('masters.ClassMaster', on_delete=models.PROTECT, related_name='discount_approval_requests', null=True, blank=True)
    sec_id = models.ForeignKey('masters.SectionMaster', on_delete=models.PROTECT, related_name='discount_approval_requests', null=True, blank=True)
    session = models.CharField(max_length=20)

    category_id = models.IntegerField(null=True, blank=True)
    category_name = models.CharField(max_length=100, blank=True)

    rows = models.JSONField(default=list)  # [{head_number, head_name, month, month_name, discount_amount, due}]
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    request_remarks = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='pending')

    requested_by = models.IntegerField(null=True, blank=True)
    requested_by_name = models.CharField(max_length=200, blank=True)
    reviewed_by = models.IntegerField(null=True, blank=True)
    reviewed_by_name = models.CharField(max_length=200, blank=True)
    review_remarks = models.CharField(max_length=300, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'discount_approval_requests'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.student_name} — ₹{self.total_amount} ({self.status})'


class ActivityLog(models.Model):
    """Tenant-scoped audit log — every meaningful user action in the fee panel."""
    ACTION_CREATE = 'create'
    ACTION_UPDATE = 'update'
    ACTION_DELETE = 'delete'
    ACTION_VIEW   = 'view'
    ACTION_PRINT  = 'print'
    ACTION_EXPORT = 'export'
    ACTION_LOGIN  = 'login'
    ACTION_PAY    = 'payment'

    ACTION_CHOICES = [
        (ACTION_CREATE, 'Created'),
        (ACTION_UPDATE, 'Updated'),
        (ACTION_DELETE, 'Deleted'),
        (ACTION_VIEW,   'Viewed'),
        (ACTION_PRINT,  'Printed'),
        (ACTION_EXPORT, 'Exported'),
        (ACTION_LOGIN,  'Login'),
        (ACTION_PAY,    'Payment'),
    ]

    user_id    = models.IntegerField(default=0)
    user_name  = models.CharField(max_length=200, blank=True)
    user_role  = models.CharField(max_length=50, blank=True)
    action     = models.CharField(max_length=20, choices=ACTION_CHOICES)
    module     = models.CharField(max_length=100)          # Fee, Student, Transport, Frontdesk …
    sub_module = models.CharField(max_length=100, blank=True)  # HalfDay, Receipt, BookSet …
    description = models.TextField()                        # human-readable sentence
    record_id  = models.IntegerField(null=True, blank=True)
    record_name = models.CharField(max_length=300, blank=True)  # student name / receipt no / …
    ip_address = models.CharField(max_length=45, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'activity_logs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user_name} {self.action} {self.module} @ {self.created_at:%Y-%m-%d %H:%M}'


# ---------------------------------------------------------------------------
# Administration > Accounting > Daily Expense
# ---------------------------------------------------------------------------

class ExpenseHead(models.Model):
    """Define Head — top-level expense category, e.g. 'Utilities', 'Stationery'."""
    name = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'expense_heads'
        ordering = ['name']

    def __str__(self):
        return self.name


class ExpenseSubhead(models.Model):
    """Define Subheads — optional finer breakdown under a head, e.g.
    'Electricity Bill' / 'Water Bill' under 'Utilities'."""
    head = models.ForeignKey(ExpenseHead, on_delete=models.CASCADE, related_name='subheads')
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'expense_subheads'
        ordering = ['name']
        unique_together = [('head', 'name')]

    def __str__(self):
        return f'{self.head.name} / {self.name}'


class ExpenseAccount(models.Model):
    """Define Accounts — the cash/bank account an expense is paid from.
    opening_balance defaults to total fees collected to date (school's cash
    inflow) at the moment the account is created, editable before save;
    kept as a fixed starting point afterwards — the running balance
    (opening_balance - expenses posted against this account) is computed
    live wherever it's shown, not stored."""
    ACCOUNT_TYPE_CHOICES = [('cash', 'Cash'), ('bank', 'Bank')]

    name = models.CharField(max_length=100, unique=True)
    account_type = models.CharField(max_length=10, choices=ACCOUNT_TYPE_CHOICES, default='cash')
    bank_name = models.CharField(max_length=100, blank=True)
    account_number = models.CharField(max_length=50, blank=True)
    opening_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'expense_accounts'
        ordering = ['name']

    def __str__(self):
        return self.name


class DailyExpense(models.Model):
    """A single expense entry posted against one account/head/subhead."""
    date = models.DateField(default=timezone.now)
    account = models.ForeignKey(ExpenseAccount, on_delete=models.PROTECT, related_name='expenses')
    head = models.ForeignKey(ExpenseHead, on_delete=models.PROTECT, related_name='expenses')
    subhead = models.ForeignKey(ExpenseSubhead, on_delete=models.SET_NULL, null=True, blank=True, related_name='expenses')
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    paid_to = models.CharField(max_length=150, blank=True)
    remarks = models.CharField(max_length=255, blank=True)
    session = models.CharField(max_length=20, blank=True)
    created_by = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'daily_expenses'
        ordering = ['-date', '-created_at']

    def __str__(self):
        return f'{self.date} - {self.head.name} - ₹{self.amount} ({self.account.name})'
