from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0017_studentnotice_drop_text_fields'),
    ]

    operations = [
        migrations.AddField(
            model_name='studentnotice',
            name='sender_type',
            field=models.CharField(
                blank=True, default='',
                choices=[('admin', 'Admin'), ('teacher', 'Teacher')],
                max_length=10,
            ),
        ),
    ]
