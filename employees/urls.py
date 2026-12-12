from django.urls import re_path

from .views import EmployeeDetailAPIView, EmployeeListCreateAPIView, EmployeeMetaAPIView

urlpatterns = [
    re_path(r'^employees/meta/?$', EmployeeMetaAPIView.as_view(), name='api-employee-meta'),
    re_path(r'^employees/?$', EmployeeListCreateAPIView.as_view(), name='api-employee-list-create'),
    re_path(r'^employees/(?P<pk>\d+)/?$', EmployeeDetailAPIView.as_view(), name='api-employee-detail'),
]
