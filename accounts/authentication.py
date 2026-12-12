from functools import wraps
from urllib.parse import urlencode

from django.shortcuts import redirect
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import AuthToken

AUTH_COOKIE_NAME = 'auth_token'


def extract_token_key(request):
    """Extract token key from Authorization header (Bearer/Token) or auth_token cookie."""
    auth_header = request.META.get('HTTP_AUTHORIZATION', '').strip()
    if auth_header:
        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() not in ('bearer', 'token'):
            raise AuthenticationFailed('Invalid authorization header format.')
        return parts[1], True

    cookie_token = request.COOKIES.get(AUTH_COOKIE_NAME, '').strip()
    if cookie_token:
        return cookie_token, False

    return None, False


def validate_token_key(key):
    """Validate token key against database, checking expiry and user active state."""
    token_obj = AuthToken.objects.select_related('user').filter(key=key).first()
    if token_obj is None:
        raise AuthenticationFailed('Invalid or revoked authentication token.')
    if token_obj.is_expired():
        token_obj.delete()
        raise AuthenticationFailed('Authentication token has expired.')
    if not token_obj.user.is_active:
        raise AuthenticationFailed('User account is inactive.')
    return token_obj


class BearerAndCookieTokenAuthentication(BaseAuthentication):
    """DRF authentication supporting Authorization: Bearer/Token <key> and HttpOnly cookie."""

    def authenticate(self, request):
        key, _from_header = extract_token_key(request)
        if not key:
            return None
        token_obj = validate_token_key(key)
        return (token_obj.user, token_obj)

    def authenticate_header(self, request):
        return 'Bearer'


def get_authenticated_user_from_page_request(request):
    """Return (user, token_obj) if request has a valid token, else (None, None)."""
    try:
        key, _ = extract_token_key(request)
        if not key:
            return None, None
        token_obj = validate_token_key(key)
        return token_obj.user, token_obj
    except AuthenticationFailed:
        return None, None


def token_login_required(view_func):
    """Protect HTML frontend views by verifying a valid token and redirecting to /login/."""

    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        user, token_obj = get_authenticated_user_from_page_request(request)
        if user is None:
            query = urlencode({'next': request.get_full_path()})
            response = redirect(f'/login/?{query}')
            response.delete_cookie(AUTH_COOKIE_NAME)
            return response
        request.token_user = user
        request.auth_token = token_obj
        return view_func(request, *args, **kwargs)

    return _wrapped
