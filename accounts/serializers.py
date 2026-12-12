from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Public representation of an authenticated user (never exposes password hashes)."""

    role_display = serializers.CharField(source='get_role_display', read_only=True)
    can_write_employees = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = [
            'id',
            'email',
            'full_name',
            'role',
            'role_display',
            'can_write_employees',
            'date_joined',
        ]
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    """Validates user signup, enforces unique email, and hashes password via Argon2/bcrypt."""

    full_name = serializers.CharField(max_length=120, trim_whitespace=True)
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    confirm_password = serializers.CharField(
        write_only=True, required=False, allow_blank=False
    )
    role = serializers.ChoiceField(
        choices=[
            (User.Role.HR_MANAGER, 'HR Manager'),
            (User.Role.VIEWER, 'Viewer'),
        ],
        required=False,
        default=User.Role.HR_MANAGER,
    )

    def validate_full_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError('Full name must be at least 2 characters long.')
        return cleaned

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('An account with this email address already exists.')
        return normalized

    def validate(self, attrs):
        password = attrs.get('password')
        confirm_password = attrs.pop('confirm_password', None)
        if confirm_password is not None and password != confirm_password:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})

        candidate_user = User(
            email=attrs.get('email', ''),
            full_name=attrs.get('full_name', ''),
        )
        try:
            validate_password(password, user=candidate_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})

        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            full_name=validated_data['full_name'],
            role=validated_data.get('role', User.Role.HR_MANAGER),
        )


class LoginSerializer(serializers.Serializer):
    """Validates login credentials against email and hashed password."""

    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        email = attrs.get('email', '').strip().lower()
        password = attrs.get('password', '')
        user = authenticate(
            request=self.context.get('request'),
            username=email,
            password=password,
        )
        if user is None:
            raise serializers.ValidationError(
                {'detail': 'Invalid email or password.'},
                code='authorization',
            )
        if not user.is_active:
            raise serializers.ValidationError(
                {'detail': 'This account is inactive.'},
                code='authorization',
            )
        attrs['user'] = user
        return attrs
