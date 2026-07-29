from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0017_feepaidonline_months_breakdown'),
    ]

    operations = [
        migrations.AddField(
            model_name='studentfeeheadmonthdiscount',
            name='category_name',
            field=models.CharField(max_length=100, blank=True),
        ),
    ]
