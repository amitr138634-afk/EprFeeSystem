from django.db import migrations, models


class Migration(migrations.Migration):
    """FeeAmount.session is no longer user-entered — the server injects the
    active session automatically (SessionScopedMixin), matching FeeHead."""

    dependencies = [
        ('fees', '0019_alter_feehead_session_unique'),
    ]

    operations = [
        migrations.AlterField(
            model_name='feeamount',
            name='session',
            field=models.CharField(blank=True, max_length=20),
        ),
    ]
