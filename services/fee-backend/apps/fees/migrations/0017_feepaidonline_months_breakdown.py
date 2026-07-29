from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0016_discountapprovalrequest'),
    ]

    operations = [
        migrations.AddField(
            model_name='feepaidonline',
            name='months_breakdown',
            field=models.JSONField(default=dict, blank=True),
        ),
    ]
