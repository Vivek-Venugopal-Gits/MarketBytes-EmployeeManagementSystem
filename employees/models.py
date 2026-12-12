from django.conf import settings
from django.db import models


class Employee(models.Model):
    """Employee record storing all 9 required directory attributes."""

    class Status(models.TextChoices):
        ACTIVE = 'Active', 'Active'
        ON_LEAVE = 'OnLeave', 'On Leave'
        INACTIVE = 'Inactive', 'Inactive'

    employee_id = models.CharField(max_length=32, unique=True, db_index=True)
    full_name = models.CharField(max_length=120, db_index=True)
    email = models.EmailField(max_length=255, unique=True, db_index=True)
    phone = models.CharField(max_length=24, db_index=True)
    department = models.CharField(max_length=80, db_index=True)
    designation = models.CharField(max_length=100, db_index=True)
    salary = models.DecimalField(max_digits=12, decimal_places=2)
    joining_date = models.DateField(db_index=True)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_employees',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']

    def save(self, *args, **kwargs):
        if self.employee_id:
            self.employee_id = self.employee_id.strip()
        if self.full_name:
            self.full_name = self.full_name.strip()
        if self.email:
            self.email = self.email.strip().lower()
        if self.phone:
            self.phone = self.phone.strip()
        if self.department:
            self.department = self.department.strip()
        if self.designation:
            self.designation = self.designation.strip()
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.employee_id} - {self.full_name}'
