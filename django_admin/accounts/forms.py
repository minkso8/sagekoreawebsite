from django import forms
from django.contrib.auth import get_user_model
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm
from django.utils import timezone

User = get_user_model()


class SignupForm(UserCreationForm):
    email = forms.EmailField(required=True)
    full_name = forms.CharField(max_length=150, required=True)
    date_of_birth = forms.DateField(required=True, input_formats=['%Y-%m-%d'])
    school = forms.CharField(max_length=255, required=True)

    class Meta(UserCreationForm.Meta):
        model = User
        fields = (
            'email',
            'full_name',
            'date_of_birth',
            'school',
            'username',
            'password1',
            'password2',
        )

    def clean_email(self):
        email = self.cleaned_data['email'].strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise forms.ValidationError('이미 사용 중인 이메일입니다.')
        return email

    def clean_date_of_birth(self):
        dob = self.cleaned_data['date_of_birth']
        if dob >= timezone.localdate():
            raise forms.ValidationError('생년월일은 오늘 이전이어야 합니다.')
        return dob

    def save(self, commit=True):
        user = super().save(commit=False)
        user.email = self.cleaned_data['email']
        user.full_name = self.cleaned_data['full_name'].strip()
        user.date_of_birth = self.cleaned_data['date_of_birth']
        user.school = self.cleaned_data['school'].strip()
        if commit:
            user.save()
        return user


class LoginForm(AuthenticationForm):
    username = forms.CharField(label='아이디 또는 이메일', max_length=254)
