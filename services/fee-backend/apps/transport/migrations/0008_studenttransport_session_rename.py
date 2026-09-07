# Hand-written for consistency with the same approach used in apps/fees/
# apps/masters this change — session_year -> session on StudentTransport.
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('transport', '0007_route_incharge_staff_ids'),
    ]

    operations = [
        migrations.RenameField(model_name='studenttransport', old_name='session_year', new_name='session'),
    ]
