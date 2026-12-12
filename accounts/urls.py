from django.urls import re_path

from .views import LoginAPIView, LogoutAPIView, MeAPIView, RegisterAPIView

urlpatterns = [
    re_path(r'^auth/register/?$', RegisterAPIView.as_view(), name='api-register'),
    re_path(r'^auth/login/?$', LoginAPIView.as_view(), name='api-login'),
    re_path(r'^auth/logout/?$', LogoutAPIView.as_view(), name='api-logout'),
    re_path(r'^auth/me/?$', MeAPIView.as_view(), name='api-me'),
]
