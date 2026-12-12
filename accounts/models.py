import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    """Custom manager for User model using unique email as login identifier."""

    def create_user(self, email, password=None, full_name='', role=None, **extra_fields):
        if not email:
            raise ValueError('An email address is required.')
        if not password:
            raise ValueError('A password is required.')

        normalized_email = self.normalize_email(email).strip().lower()
        user_role = role or User.Role.HR_MANAGER
        user = self.model(
            email=normalized_email,
            full_name=full_name.strip(),
            role=user_role,
            **extra_fields,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, full_name='System Administrator', **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)

        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')

        return self.create_user(
            email=email,
            password=password,
            full_name=full_name,
            role=User.Role.ADMIN,
            **extra_fields,
        )


class User(AbstractBaseUser, PermissionsMixin):
    """Application user with role-based access and Argon2/bcrypt hashed passwords."""

    class Role(models.TextChoices):
        ADMIN = 'ADMIN', 'Admin'
        HR_MANAGER = 'HR_MANAGER', 'HR Manager'
        VIEWER = 'VIEWER', 'Viewer'

    email = models.EmailField(unique=True, max_length=255)
    full_name = models.CharField(max_length=120)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.HR_MANAGER)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    class Meta:
        ordering = ['-date_joined']

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.strip().lower()
        if self.full_name:
            self.full_name = self.full_name.strip()
        super().save(*args, **kwargs)

    @property
    def can_write_employees(self):
        return self.role in (self.Role.ADMIN, self.Role.HR_MANAGER)

    def __str__(self):
        return f'{self.full_name} ({self.email})'


class AuthToken(models.Model):
    """Revocable expiring session token for API and frontend authentication."""

    key = models.CharField(max_length=64, unique=True, db_index=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='auth_tokens',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ['-created_at']

    def is_expired(self):
        return timezone.now() >= self.expires_at

    @classmethod
    def issue_for_user(cls, user):
        hours = getattr(settings, 'TOKEN_EXPIRY_HOURS', 24)
        return cls.objects.create(
            key=secrets.token_hex(32),
            user=user,
            expires_at=timezone.now() + timedelta(hours=hours),
        )

    def __str__(self):
        return f'Token({self.user.email}, expires={self.expires_at.isoformat()})'
