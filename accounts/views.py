from django.conf import settings
from django.shortcuts import redirect, render
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .authentication import AUTH_COOKIE_NAME, get_authenticated_user_from_page_request
from .models import AuthToken
from .serializers import LoginSerializer, RegisterSerializer, UserSerializer


class RegisterAPIView(APIView):
    """POST /api/auth/register — create a new user with hashed password and unique email."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                'message': 'Registration successful. You can now sign in.',
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginAPIView(APIView):
    """POST /api/auth/login — verify credentials, issue token, and set HttpOnly cookie."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        try:
            serializer.is_valid(raise_exception=True)
        except ValidationError as exc:
            # Return 401 when credentials fail authentication, 400 for missing/malformed fields.
            if exc.get_codes() == {'detail': ['authorization']}:
                return Response(exc.detail, status=status.HTTP_401_UNAUTHORIZED)
            raise

        user = serializer.validated_data['user']
        token = AuthToken.issue_for_user(user)
        max_age = getattr(settings, 'TOKEN_EXPIRY_HOURS', 24) * 3600

        response = Response(
            {
                'token': token.key,
                'expires_at': token.expires_at.isoformat(),
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )
        response.set_cookie(
            key=AUTH_COOKIE_NAME,
            value=token.key,
            max_age=max_age,
            httponly=True,
            samesite='Lax',
            path='/',
        )
        return response


class LogoutAPIView(APIView):
    """POST /api/auth/logout/ — revoke active auth token and clear auth cookie."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        if isinstance(request.auth, AuthToken):
            request.auth.delete()
        response = Response(
            {'message': 'Logged out successfully.'},
            status=status.HTTP_200_OK,
        )
        response.delete_cookie(AUTH_COOKIE_NAME, path='/')
        return response


class MeAPIView(APIView):
    """GET /api/auth/me — return the authenticated user's profile and role."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = UserSerializer(request.user).data
        if isinstance(request.auth, AuthToken):
            data['token_expires_at'] = request.auth.expires_at.isoformat()
        return Response(data, status=status.HTTP_200_OK)


def login_page(request):
    """Render login page or redirect authenticated users to the employee directory."""
    user, _ = get_authenticated_user_from_page_request(request)
    if user is not None:
        return redirect('/employees/')
    return render(request, 'login.html')


def register_page(request):
    """Render registration page or redirect authenticated users to the employee directory."""
    user, _ = get_authenticated_user_from_page_request(request)
    if user is not None:
        return redirect('/employees/')
    return render(request, 'register.html')
