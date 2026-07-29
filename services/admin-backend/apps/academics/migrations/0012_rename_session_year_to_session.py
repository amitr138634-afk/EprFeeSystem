from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0011_datesheet_studentnotice_staffnotice'),
    ]

    operations = [
        migrations.RenameField('datesheet', 'session_year', 'session'),
        migrations.RenameField('studentnotice', 'session_year', 'session'),
        migrations.RenameField('staffnotice', 'session_year', 'session'),
    ]
