from django.db import models


class LegacyUser(models.Model):
    id = models.AutoField(primary_key=True)
    email = models.EmailField(unique=True)
    username = models.CharField(max_length=150, null=True, blank=True)
    password_hash = models.CharField(max_length=255)
    team_name = models.CharField(max_length=255)
    contact_name = models.CharField(max_length=255)
    full_name = models.CharField(max_length=150, null=True, blank=True)
    birth_date = models.CharField(max_length=20, null=True, blank=True)
    school_name = models.CharField(max_length=255, null=True, blank=True)
    role = models.CharField(max_length=30)
    created_at = models.TextField()

    class Meta:
        db_table = 'users'
        managed = False
        verbose_name = 'Site User (Node)'
        verbose_name_plural = 'Site Users (Node)'

    def __str__(self):
        return self.username or self.email


class Notice(models.Model):
    id = models.AutoField(primary_key=True)
    title = models.CharField(max_length=255)
    content = models.TextField()
    created_at = models.TextField()
    author = models.ForeignKey(
        LegacyUser,
        db_column='author_id',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='legacy_notices',
    )

    class Meta:
        db_table = 'notices'
        managed = False

    def __str__(self):
        return self.title


class Submission(models.Model):
    id = models.AutoField(primary_key=True)
    user = models.ForeignKey(
        LegacyUser,
        db_column='user_id',
        on_delete=models.CASCADE,
        related_name='legacy_submissions',
    )
    team_name = models.CharField(max_length=255)
    business_name = models.CharField(max_length=255)
    school_name = models.CharField(max_length=255)
    representative_name = models.CharField(max_length=255, null=True, blank=True)
    contact_email = models.EmailField(null=True, blank=True)
    document_summary = models.TextField()
    business_plan_file_path = models.TextField(null=True, blank=True)
    business_plan_original_name = models.TextField(null=True, blank=True)
    business_plan_mime_type = models.CharField(max_length=255, null=True, blank=True)
    file_path = models.TextField()
    original_name = models.TextField()
    mime_type = models.CharField(max_length=255)
    consent_file_path = models.TextField(null=True, blank=True)
    consent_original_name = models.TextField(null=True, blank=True)
    consent_mime_type = models.CharField(max_length=255, null=True, blank=True)
    created_at = models.TextField()

    class Meta:
        db_table = 'submissions'
        managed = False

    def __str__(self):
        return f'{self.team_name} - {self.business_name}'
