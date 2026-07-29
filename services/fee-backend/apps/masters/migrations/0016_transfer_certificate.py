from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('masters', '0015_remove_class_session'),
    ]

    operations = [
        migrations.AddField(
            model_name='student',
            name='tc_issue',
            field=models.CharField(blank=True, default='no', max_length=5),
        ),
        migrations.AddField(
            model_name='student',
            name='is_shown',
            field=models.CharField(blank=True, default='yes', max_length=5),
        ),
        migrations.CreateModel(
            name='TransferCertificate',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('stu_id', models.IntegerField(unique=True)),
                ('sl_no', models.CharField(blank=True, max_length=20)),
                ('admission_no', models.CharField(blank=True, max_length=20)),
                ('student_name', models.CharField(blank=True, max_length=200)),
                ('father_guardian_name', models.CharField(blank=True, max_length=200)),
                ('mother_name', models.CharField(blank=True, max_length=200)),
                ('nationality', models.CharField(blank=True, default='Indian', max_length=100)),
                ('sc_st', models.CharField(blank=True, default='NA', max_length=100)),
                ('first_admission_class', models.CharField(blank=True, max_length=200)),
                ('dob_admission_register', models.CharField(blank=True, max_length=100)),
                ('last_class_studied', models.CharField(blank=True, max_length=50)),
                ('last_exam_result', models.CharField(blank=True, max_length=300)),
                ('failed_details', models.CharField(blank=True, default='NA', max_length=200)),
                ('subjects_studied', models.TextField(blank=True)),
                ('qualified_promotion_to', models.CharField(blank=True, max_length=100)),
                ('dues_paid_upto', models.CharField(blank=True, max_length=100)),
                ('fee_concession', models.CharField(blank=True, default='NO', max_length=200)),
                ('total_working_days', models.CharField(blank=True, max_length=20)),
                ('working_days_present', models.CharField(blank=True, max_length=20)),
                ('ncc_scout_guide', models.CharField(blank=True, default='NA', max_length=200)),
                ('games_activities', models.TextField(blank=True, default='NA')),
                ('general_conduct', models.CharField(blank=True, default='GOOD', max_length=100)),
                ('application_date', models.DateField(blank=True, null=True)),
                ('issue_date', models.DateField(blank=True, null=True)),
                ('reason_for_leaving', models.CharField(blank=True, max_length=300)),
                ('remarks', models.TextField(blank=True)),
                ('generated_by', models.IntegerField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'db_table': 'transfer_certificates'},
        ),
    ]
