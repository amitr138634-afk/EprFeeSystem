from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0017_tc_typed_fields'),
    ]

    operations = [
        migrations.CreateModel(
            name='CharacterCertificate',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id', models.IntegerField(unique=True)),
                ('name', models.CharField(blank=True, max_length=200)),
                ('father_name', models.CharField(blank=True, max_length=200)),
                ('mother_name', models.CharField(blank=True, max_length=200)),
                ('village', models.CharField(blank=True, max_length=200)),
                ('post_office', models.CharField(blank=True, max_length=200)),
                ('police_station', models.CharField(blank=True, max_length=200)),
                ('district', models.CharField(blank=True, max_length=200)),
                ('known_since_years', models.CharField(blank=True, max_length=20)),
                ('citizenship', models.CharField(blank=True, default='India', max_length=100)),
                ('gender', models.CharField(blank=True, default='M', max_length=1)),
                ('issue_date', models.DateField(blank=True, null=True)),
                ('remarks', models.TextField(blank=True)),
                ('generated_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'db_table': 'character_certificate'},
        ),
        migrations.CreateModel(
            name='BonafideCertificate',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id', models.IntegerField(unique=True)),
                ('name', models.CharField(blank=True, max_length=200)),
                ('guardian_name', models.CharField(blank=True, max_length=200)),
                ('gender', models.CharField(blank=True, default='M', max_length=1)),
                ('roll_no', models.CharField(blank=True, max_length=50)),
                ('class_course', models.CharField(blank=True, max_length=100)),
                ('academic_year', models.CharField(blank=True, max_length=20)),
                ('purpose', models.CharField(blank=True, max_length=300)),
                ('issue_date', models.DateField(blank=True, null=True)),
                ('remarks', models.TextField(blank=True)),
                ('generated_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'db_table': 'bonafide_certificate'},
        ),
    ]
