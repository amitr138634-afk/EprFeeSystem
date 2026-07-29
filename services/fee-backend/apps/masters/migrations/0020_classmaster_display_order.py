from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0019_sibling_groups'),
    ]

    operations = [
        migrations.AddField(
            model_name='classmaster',
            name='display_order',
            field=models.IntegerField(default=0, help_text='Controls list/dropdown sort order (ascending) — not alphabetical.'),
        ),
        migrations.AlterModelOptions(
            name='classmaster',
            options={'ordering': ['display_order', 'class_name']},
        ),
    ]
