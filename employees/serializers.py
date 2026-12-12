import datetime
import re
from decimal import Decimal

from django.db import IntegrityError
from rest_framework import serializers

from .models import Employee

EMPLOYEE_ID_PATTERN = re.compile(r'^[A-Za-z0-9_-]{2,32}$')
PHONE_PATTERN = re.compile(r'^[+\d\s().-]{7,24}$')


class EmployeeSerializer(serializers.ModelSerializer):
    """Validates all 9 required employee fields and enforces case-insensitive uniqueness."""

    employee_id = serializers.CharField(max_length=32, trim_whitespace=True)
    full_name = serializers.CharField(max_length=120, trim_whitespace=True)
    email = serializers.EmailField(max_length=255)
    phone = serializers.CharField(max_length=24, trim_whitespace=True)
    department = serializers.CharField(max_length=80, trim_whitespace=True)
    designation = serializers.CharField(max_length=100, trim_whitespace=True)
    salary = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal('0.00'),
    )
    joining_date = serializers.DateField()
    status = serializers.ChoiceField(choices=Employee.Status.choices)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = Employee
        fields = [
            'id',
            'employee_id',
            'full_name',
            'email',
            'phone',
            'department',
            'designation',
            'salary',
            'joining_date',
            'status',
            'status_display',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'status_display', 'created_at', 'updated_at']

    def _exclude_current(self, queryset):
        if self.instance is not None:
            return queryset.exclude(pk=self.instance.pk)
        return queryset

    def validate_employee_id(self, value):
        cleaned = value.strip()
        if not EMPLOYEE_ID_PATTERN.match(cleaned):
            raise serializers.ValidationError(
                'Employee ID must be 2-32 characters using only letters, numbers, hyphens, or underscores.'
            )
        if self._exclude_current(Employee.objects.filter(employee_id__iexact=cleaned)).exists():
            raise serializers.ValidationError(
                'An employee with this Employee ID already exists.'
            )
        return cleaned

    def validate_full_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Full name must be at least 2 characters long.')
        return cleaned

    def validate_email(self, value):
        normalized = value.strip().lower()
        if self._exclude_current(Employee.objects.filter(email__iexact=normalized)).exists():
            raise serializers.ValidationError(
                'An employee with this email address already exists.'
            )
        return normalized

    def validate_phone(self, value):
        cleaned = value.strip()
        if not PHONE_PATTERN.match(cleaned):
            raise serializers.ValidationError(
                'Enter a valid phone number (digits, spaces, +, -, parentheses).'
            )
        digits = re.sub(r'\D', '', cleaned)
        if len(digits) < 7 or len(digits) > 15:
            raise serializers.ValidationError(
                'Phone number must contain between 7 and 15 digits.'
            )
        return cleaned

    def validate_department(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Department must be at least 2 characters long.')
        return cleaned

    def validate_designation(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Designation must be at least 2 characters long.')
        return cleaned

    def validate_joining_date(self, value):
        if value < datetime.date(1950, 1, 1):
            raise serializers.ValidationError('Joining date cannot be earlier than 1950-01-01.')
        return value

    def create(self, validated_data):
        try:
            return super().create(validated_data)
        except IntegrityError as exc:
            raise serializers.ValidationError(
                {'detail': 'Duplicate employee_id or email address detected.'}
            ) from exc

    def update(self, instance, validated_data):
        try:
            return super().update(instance, validated_data)
        except IntegrityError as exc:
            raise serializers.ValidationError(
                {'detail': 'Duplicate employee_id or email address detected.'}
            ) from exc
