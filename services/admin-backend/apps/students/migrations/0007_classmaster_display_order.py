from django.db import migrations, models


class Migration(migrations.Migration):
    """State-only: class_master is owned/DDL'd by fee-backend (see its
    masters/migrations/0020_classmaster_display_order.py). This just keeps
    admin-backend's managed=False mirror model's migration state in sync —
    the AddField is a no-op against the actual DB because of managed=False."""

    dependencies = [
        ('students', '0006_remove_class_session'),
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
