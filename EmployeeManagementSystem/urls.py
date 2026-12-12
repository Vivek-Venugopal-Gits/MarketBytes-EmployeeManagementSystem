from django.contrib import admin
from django.urls import include, path

from accounts.views import login_page, register_page
from employees.views import directory_page

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('accounts.urls')),
    path('api/', include('employees.urls')),
    path('', directory_page, name='home'),
    path('employees/', directory_page, name='employees-directory'),
    path('login/', login_page, name='login'),
    path('register/', register_page, name='register'),
]
