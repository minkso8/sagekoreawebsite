from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    model = User
    list_display = ('id', 'username', 'email', 'full_name', 'school', 'is_staff', 'is_active')
    fieldsets = UserAdmin.fieldsets + (
        ('Extra profile', {'fields': ('full_name', 'date_of_birth', 'school')}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('Extra profile', {'fields': ('email', 'full_name', 'date_of_birth', 'school')}),
    )
