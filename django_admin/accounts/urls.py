from django.urls import path

from .views import UserLoginView, UserLogoutView, profile, signup

urlpatterns = [
    path('signup/', signup, name='signup'),
    path('login/', UserLoginView.as_view(), name='login'),
    path('logout/', UserLogoutView.as_view(), name='logout'),
    path('me/', profile, name='profile'),
]
