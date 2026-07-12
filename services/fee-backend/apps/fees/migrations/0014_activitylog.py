from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('fees', '0013_discountcategory'),
    ]

    operations = [
        migrations.CreateModel(
            name='ActivityLog',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('user_id',     models.IntegerField(default=0)),
                ('user_name',   models.CharField(blank=True, max_length=200)),
                ('user_role',   models.CharField(blank=True, max_length=50)),
                ('action',      models.CharField(max_length=20, choices=[
                    ('create','Created'),('update','Updated'),('delete','Deleted'),
                    ('view','Viewed'),('print','Printed'),('export','Exported'),
                    ('login','Login'),('payment','Payment'),
                ])),
                ('module',      models.CharField(max_length=100)),
                ('sub_module',  models.CharField(blank=True, max_length=100)),
                ('description', models.TextField()),
                ('record_id',   models.IntegerField(blank=True, null=True)),
                ('record_name', models.CharField(blank=True, max_length=300)),
                ('ip_address',  models.CharField(blank=True, max_length=45)),
                ('created_at',  models.DateTimeField(auto_now_add=True)),
            ],
            options={'db_table': 'activity_logs', 'ordering': ['-created_at']},
        ),
    ]
