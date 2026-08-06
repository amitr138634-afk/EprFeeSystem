from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0022_studentadditionalhead'),
    ]

    operations = [
        migrations.CreateModel(
            name='AdmitCard',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id', models.IntegerField(db_index=True)),
                ('admission_no', models.CharField(blank=True, max_length=20)),
                ('student_name', models.CharField(blank=True, max_length=200)),
                ('class_name', models.CharField(blank=True, max_length=50)),
                ('section', models.CharField(blank=True, max_length=10)),
                ('session', models.CharField(blank=True, max_length=20)),
                ('test_name', models.CharField(blank=True, max_length=100)),
                ('datesheet', models.JSONField(blank=True, default=list)),
                ('generated_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={
                'db_table': 'admit_cards',
                'ordering': ['-created_at'],
            },
        ),
    ]
