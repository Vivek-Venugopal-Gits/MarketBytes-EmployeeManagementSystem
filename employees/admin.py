from django.contrib import admin

from .models import Employee


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = (
        'employee_id',
        'full_name',
        'email',
        'department',
        'designation',
        'salary',
        'joining_date',
        'status',
    )
    list_filter = ('status', 'department', 'designation')
    search_fields = ('employee_id', 'full_name', 'email', 'phone')
    ordering = ('-created_at',)
