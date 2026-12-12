from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsAuthenticatedAndRoleAllowed(BasePermission):
    """Allow read access to any authenticated user; restrict writes to HR Manager or Admin."""

    message = 'You do not have permission to modify employee records.'

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        return getattr(user, 'can_write_employees', False)
