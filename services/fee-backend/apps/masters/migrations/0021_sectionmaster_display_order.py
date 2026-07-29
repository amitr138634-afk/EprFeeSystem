from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0020_classmaster_display_order'),
    ]

    operations = [
        migrations.AddField(
            model_name='sectionmaster',
            name='display_order',
            field=models.IntegerField(default=0, help_text='Controls list/dropdown sort order (ascending) — not alphabetical.'),
        ),
        migrations.AlterModelOptions(
            name='sectionmaster',
            options={'ordering': ['display_order', 'section']},
        ),
    ]
