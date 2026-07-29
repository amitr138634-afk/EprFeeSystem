from django.db import migrations, models


class Migration(migrations.Migration):
    """One Fee Heads configuration per session — re-saving for an existing
    session must go through edit (PATCH), not create a second row."""

    dependencies = [
        ('fees', '0018_studentfeeheadmonthdiscount_category_name'),
    ]

    operations = [
        migrations.AlterField(
            model_name='feehead',
            name='session',
            field=models.CharField(blank=True, max_length=20, unique=True),
        ),
    ]
