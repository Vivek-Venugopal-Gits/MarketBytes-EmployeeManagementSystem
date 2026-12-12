from datetime import date
from decimal import Decimal, InvalidOperation

from django.db.models import Q
from rest_framework.exceptions import ValidationError

from .models import Employee

ALLOWED_ORDERING_FIELDS = {
    'employee_id',
    '-employee_id',
    'full_name',
    '-full_name',
    'department',
    '-department',
    'designation',
    '-designation',
    'salary',
    '-salary',
    'joining_date',
    '-joining_date',
    'status',
    '-status',
    'created_at',
    '-created_at',
}


def _parse_decimal(raw_value, field_name):
    try:
        return Decimal(str(raw_value).strip())
    except (InvalidOperation, ValueError):
        raise ValidationError({field_name: f'"{raw_value}" is not a valid numeric value.'})


def _parse_iso_date(raw_value, field_name):
    try:
        return date.fromisoformat(str(raw_value).strip())
    except ValueError:
        raise ValidationError({field_name: f'"{raw_value}" must be a valid YYYY-MM-DD date.'})


def filter_employees_queryset(queryset, params):
    """Apply multi-field search, compound filters, and ordering to an Employee queryset."""
    search = (params.get('search') or params.get('q') or '').strip()
    if search:
        queryset = queryset.filter(
            Q(full_name__icontains=search)
            | Q(email__icontains=search)
            | Q(employee_id__icontains=search)
            | Q(phone__icontains=search)
        )

    department = (params.get('department') or '').strip()
    if department:
        queryset = queryset.filter(department__iexact=department)

    designation = (params.get('designation') or '').strip()
    if designation:
        queryset = queryset.filter(designation__iexact=designation)

    status_value = (params.get('status') or '').strip()
    if status_value:
        if status_value not in Employee.Status.values:
            raise ValidationError(
                {'status': f'Invalid status "{status_value}". Valid options: {", ".join(Employee.Status.values)}.'}
            )
        queryset = queryset.filter(status=status_value)

    raw_salary_min = (params.get('salary_min') or params.get('min_salary') or '').strip()
    raw_salary_max = (params.get('salary_max') or params.get('max_salary') or '').strip()
    salary_min = _parse_decimal(raw_salary_min, 'salary_min') if raw_salary_min else None
    salary_max = _parse_decimal(raw_salary_max, 'salary_max') if raw_salary_max else None

    if salary_min is not None and salary_max is not None and salary_min > salary_max:
        raise ValidationError({'salary_min': 'Minimum salary cannot exceed maximum salary.'})
    if salary_min is not None:
        queryset = queryset.filter(salary__gte=salary_min)
    if salary_max is not None:
        queryset = queryset.filter(salary__lte=salary_max)

    raw_start = (params.get('joining_date_start') or params.get('start_date') or '').strip()
    raw_end = (params.get('joining_date_end') or params.get('end_date') or '').strip()
    start_date = _parse_iso_date(raw_start, 'joining_date_start') if raw_start else None
    end_date = _parse_iso_date(raw_end, 'joining_date_end') if raw_end else None

    if start_date is not None and end_date is not None and start_date > end_date:
        raise ValidationError({'joining_date_start': 'Start date cannot be after end date.'})
    if start_date is not None:
        queryset = queryset.filter(joining_date__gte=start_date)
    if end_date is not None:
        queryset = queryset.filter(joining_date__lte=end_date)

    ordering = (params.get('ordering') or '').strip()
    if ordering:
        if ordering not in ALLOWED_ORDERING_FIELDS:
            raise ValidationError({'ordering': f'Unsupported ordering field "{ordering}".'})
        queryset = queryset.order_by(ordering, '-id')

    return queryset
