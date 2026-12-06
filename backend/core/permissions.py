"""
Custom permission classes for Water Invoices Project.
Provides role-based access control based on UserProfile.role.
"""
from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsAdmin(BasePermission):
    """
    Only allow users with Admin role in their UserProfile.
    Superusers are always allowed.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        profile = getattr(request.user, 'profile', None)
        return profile is not None and profile.role == 'Admin'


class IsAdminOrReadOnly(BasePermission):
    """
    Allow read-only access to any authenticated user.
    Write operations (POST, PUT, PATCH, DELETE) require Admin role.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        if request.user.is_superuser:
            return True
        profile = getattr(request.user, 'profile', None)
        return profile is not None and profile.role == 'Admin'
