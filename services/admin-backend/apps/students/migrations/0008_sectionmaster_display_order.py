from django.db import migrations, models


class Migration(migrations.Migration):
    """State-only: sec_master is owned/DDL'd by fee-backend (see its
    masters/migrations/0021_sectionmaster_display_order.py). This just keeps
    admin-backend's managed=False mirror model's migration state in sync —
    the AddField is a no-op against the actual DB because of managed=False."""

    dependencies = [
        ('students', '0007_classmaster_display_order'),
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
