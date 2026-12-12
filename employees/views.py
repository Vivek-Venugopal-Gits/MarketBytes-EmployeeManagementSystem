from django.db.models import Count, Q
from django.shortcuts import render
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.authentication import token_login_required
from accounts.permissions import IsAuthenticatedAndRoleAllowed

from .filters import filter_employees_queryset
from .models import Employee
from .pagination import EmployeePagination
from .serializers import EmployeeSerializer


class EmployeeListCreateAPIView(generics.ListCreateAPIView):
    """GET /api/employees (search, filter, paginate) and POST /api/employees (create)."""

    serializer_class = EmployeeSerializer
    permission_classes = [IsAuthenticatedAndRoleAllowed]
    pagination_class = EmployeePagination

    def get_queryset(self):
        return filter_employees_queryset(Employee.objects.all(), self.request.query_params)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class EmployeeDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    """GET, PUT, PATCH, DELETE /api/employees/{id}."""

    queryset = Employee.objects.all()
    serializer_class = EmployeeSerializer
    permission_classes = [IsAuthenticatedAndRoleAllowed]


class EmployeeMetaAPIView(APIView):
    """GET /api/employees/meta/ — distinct filter options and workforce summary counts."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        departments = list(
            Employee.objects.order_by('department')
            .values_list('department', flat=True)
            .distinct()
        )
        designations = list(
            Employee.objects.order_by('designation')
            .values_list('designation', flat=True)
            .distinct()
        )
        summary = Employee.objects.aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(status=Employee.Status.ACTIVE)),
            on_leave=Count('id', filter=Q(status=Employee.Status.ON_LEAVE)),
            inactive=Count('id', filter=Q(status=Employee.Status.INACTIVE)),
        )
        return Response(
            {
                'departments': departments,
                'designations': designations,
                'statuses': [
                    {'value': choice.value, 'label': choice.label}
                    for choice in Employee.Status
                ],
                'summary': summary,
            },
            status=status.HTTP_200_OK,
        )


@token_login_required
def directory_page(request):
    """Render the protected employee directory dashboard."""
    return render(
        request,
        'dashboard.html',
        {
            'current_user': request.token_user,
        },
    )
