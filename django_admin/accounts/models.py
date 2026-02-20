from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150)
    date_of_birth = models.DateField(null=True, blank=True)
    school = models.CharField(max_length=255, blank=True)

    def __str__(self) -> str:
        return self.username or self.email
