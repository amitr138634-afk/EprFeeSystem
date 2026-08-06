from django.db import migrations, models


class Migration(migrations.Migration):
    """Half Day Request now captures the same pickup-person detail the front
    desk's Half Day gate log does (taken_by/person_name/mobile/relation) plus
    an intended leave_time — student app parity with the fee panel's Add
    Half Day form (minus gate-only fields: photo, actual return, since those
    can only be captured at the physical handover)."""

    dependencies = [
        ('frontdesk', '0005_halfdayrequest'),
    ]

    operations = [
        migrations.AddField(
            model_name='halfdayrequest',
            name='leave_time',
            field=models.TimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='halfdayrequest',
            name='taken_by',
            field=models.CharField(choices=[('father', 'Father'), ('mother', 'Mother'), ('guardian', 'Guardian'), ('other', 'Other')], default='father', max_length=10),
        ),
        migrations.AddField(
            model_name='halfdayrequest',
            name='person_name',
            field=models.CharField(blank=True, max_length=200),
        ),
        migrations.AddField(
            model_name='halfdayrequest',
            name='mobile',
            field=models.CharField(blank=True, max_length=15),
        ),
        migrations.AddField(
            model_name='halfdayrequest',
            name='relation',
            field=models.CharField(blank=True, max_length=50),
        ),
    ]
