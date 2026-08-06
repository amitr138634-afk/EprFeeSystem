from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0023_admitcard'),
    ]

    operations = [
        migrations.CreateModel(
            name='IDCard',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id', models.IntegerField(db_index=True)),
                ('admission_no', models.CharField(blank=True, max_length=20)),
                ('student_name', models.CharField(blank=True, max_length=200)),
                ('class_name', models.CharField(blank=True, max_length=50)),
                ('section', models.CharField(blank=True, max_length=10)),
                ('session', models.CharField(blank=True, max_length=20)),
                ('generated_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'id_cards',
                'ordering': ['-created_at'],
                'unique_together': {('stu_id', 'session')},
            },
        ),
    ]
