"""
Security tests for Water Invoices Project.
Tests authentication enforcement, role-based access control, and privilege escalation prevention.
"""
from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status
from customers.models import UserProfile, Region, District, Customer, CustomerAccount


class AuthenticationEnforcementTests(TestCase):
    """Verify all API endpoints reject unauthenticated requests."""

    def setUp(self):
        self.client = APIClient()

    def test_customers_list_requires_auth(self):
        res = self.client.get('/api/v1/customers/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_meters_list_requires_auth(self):
        res = self.client.get('/api/v1/meters/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_readings_list_requires_auth(self):
        res = self.client.get('/api/v1/meters/readings/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invoices_list_requires_auth(self):
        res = self.client.get('/api/v1/billing/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_payments_list_requires_auth(self):
        res = self.client.get('/api/v1/payments/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_users_list_requires_auth(self):
        res = self.client.get('/api/v1/customers/users/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_system_settings_requires_auth(self):
        res = self.client.get('/api/v1/billing/settings/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_regions_list_requires_auth(self):
        res = self.client.get('/api/v1/customers/regions/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_districts_list_requires_auth(self):
        res = self.client.get('/api/v1/customers/districts/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_tariffs_list_requires_auth(self):
        res = self.client.get('/api/v1/billing/tariffs/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_accounts_list_requires_auth(self):
        res = self.client.get('/api/v1/customers/accounts/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_token_endpoint_rejects_wrong_password(self):
        User.objects.create_user(username='testuser', password='correct123')
        res = self.client.post('/api/v1/token/', {
            'username': 'testuser',
            'password': 'wrongpassword'
        })
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_token_endpoint_accepts_correct_password(self):
        User.objects.create_user(username='testuser', password='correct123')
        res = self.client.post('/api/v1/token/', {
            'username': 'testuser',
            'password': 'correct123'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)


class RoleBasedAccessTests(TestCase):
    """Verify role-based access control on write operations."""

    def setUp(self):
        # Create admin user
        self.admin_user = User.objects.create_user(
            username='admin_user', password='AdminPass123!',
            first_name='مدير', last_name='النظام'
        )
        UserProfile.objects.create(user=self.admin_user, role='Admin')

        # Create regular user (Collector)
        self.regular_user = User.objects.create_user(
            username='collector_user', password='CollectorPass123!',
            first_name='محصل', last_name='مالي'
        )
        UserProfile.objects.create(user=self.regular_user, role='Collector')

        self.admin_client = APIClient()
        self.admin_client.force_authenticate(user=self.admin_user)

        self.regular_client = APIClient()
        self.regular_client.force_authenticate(user=self.regular_user)

    def test_regular_user_cannot_create_user(self):
        """Non-admin cannot create new users."""
        res = self.regular_client.post('/api/v1/customers/users/', {
            'username': 'newuser',
            'password': 'NewUser123!',
            'first_name': 'جديد',
            'role': 'Collector',
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_user(self):
        """Admin can create new users."""
        res = self.admin_client.post('/api/v1/customers/users/', {
            'username': 'newuser',
            'password': 'NewUser123!',
            'first_name': 'جديد',
            'role': 'Collector',
        })
        self.assertIn(res.status_code, [status.HTTP_200_OK, status.HTTP_201_CREATED])

    def test_regular_user_cannot_delete_user(self):
        """Non-admin cannot delete users."""
        target = User.objects.create_user(username='target', password='TargetPass1!')
        res = self.regular_client.delete(f'/api/v1/customers/users/{target.id}/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_delete_user(self):
        """Admin can delete users."""
        target = User.objects.create_user(username='target', password='TargetPass1!')
        res = self.admin_client.delete(f'/api/v1/customers/users/{target.id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)

    def test_regular_user_cannot_create_region(self):
        """Non-admin cannot create regions (write operation)."""
        res = self.regular_client.post('/api/v1/customers/regions/', {
            'name': 'منطقة جديدة'
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_regular_user_can_read_regions(self):
        """Non-admin can read regions."""
        Region.objects.create(name='المنطقة الأولى')
        res = self.regular_client.get('/api/v1/customers/regions/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_regular_user_cannot_modify_system_settings(self):
        """Non-admin cannot modify system settings."""
        res = self.regular_client.post('/api/v1/billing/settings/', {
            'company_name': 'شركة مخترقة'
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_modify_system_settings(self):
        """Admin can modify system settings."""
        res = self.admin_client.post('/api/v1/billing/settings/', {
            'company_name': 'الشركة الرسمية'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_regular_user_can_read_system_settings(self):
        """Non-admin can read system settings."""
        res = self.regular_client.get('/api/v1/billing/settings/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)


class PrivilegeEscalationTests(TestCase):
    """Verify users cannot escalate their own privileges."""

    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_user', password='AdminPass123!',
            first_name='مدير', last_name='النظام'
        )
        UserProfile.objects.create(user=self.admin_user, role='Admin')

        self.collector_user = User.objects.create_user(
            username='collector_user', password='CollectorPass123!',
            first_name='محصل', last_name='مالي'
        )
        UserProfile.objects.create(user=self.collector_user, role='Collector')

        self.admin_client = APIClient()
        self.admin_client.force_authenticate(user=self.admin_user)

        self.collector_client = APIClient()
        self.collector_client.force_authenticate(user=self.collector_user)

    def test_collector_cannot_promote_self_to_admin(self):
        """A collector cannot change their own role to Admin via user API."""
        # Collector doesn't have access to UserViewSet at all (IsAdmin)
        res = self.collector_client.patch(
            f'/api/v1/customers/users/{self.collector_user.id}/',
            {'role': 'Admin'}
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_collector_cannot_create_admin_user(self):
        """A collector cannot create a new user with Admin role."""
        res = self.collector_client.post('/api/v1/customers/users/', {
            'username': 'sneaky_admin',
            'password': 'Sneaky123!',
            'first_name': 'مخترق',
            'role': 'Admin',
        })
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_collector_can_read_me_endpoint(self):
        """A collector can read their own profile via /me endpoint."""
        res = self.collector_client.get('/api/v1/customers/users/me/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['username'], 'collector_user')
        self.assertEqual(res.data['role'], 'Collector')

    def test_collector_can_list_users(self):
        """A collector can list users (needed to select collectors in forms)."""
        res = self.collector_client.get('/api/v1/customers/users/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_admin_can_promote_user(self):
        """Admin can change another user's role."""
        res = self.admin_client.patch(
            f'/api/v1/customers/users/{self.collector_user.id}/',
            {'role': 'Admin'}
        )
        self.assertIn(res.status_code, [status.HTTP_200_OK])
        self.collector_user.profile.refresh_from_db()
        self.assertEqual(self.collector_user.profile.role, 'Admin')


class UserPasswordSecurityTests(TestCase):
    """Verify password handling is secure."""

    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_user', password='AdminPass123!',
            first_name='مدير', last_name='النظام'
        )
        UserProfile.objects.create(user=self.admin_user, role='Admin')
        self.admin_client = APIClient()
        self.admin_client.force_authenticate(user=self.admin_user)

    def test_create_user_without_password_fails(self):
        """Creating a user without a password should fail."""
        res = self.admin_client.post('/api/v1/customers/users/', {
            'username': 'nopass_user',
            'first_name': 'بدون',
            'role': 'Collector',
        })
        self.assertIn(res.status_code, [status.HTTP_400_BAD_REQUEST])

    def test_create_user_with_empty_password_fails(self):
        """Creating a user with an empty password should fail."""
        res = self.admin_client.post('/api/v1/customers/users/', {
            'username': 'emptypass_user',
            'password': '',
            'first_name': 'فارغ',
            'role': 'Collector',
        })
        self.assertIn(res.status_code, [status.HTTP_400_BAD_REQUEST])

    def test_password_not_exposed_in_response(self):
        """Password hash should never be returned in API responses."""
        res = self.admin_client.post('/api/v1/customers/users/', {
            'username': 'secureuser',
            'password': 'SecurePass123!',
            'first_name': 'آمن',
            'role': 'Collector',
        })
        if res.status_code in [200, 201]:
            self.assertNotIn('password', res.data)

    def test_user_password_is_hashed(self):
        """Verify password is properly hashed (not stored as plaintext)."""
        self.admin_client.post('/api/v1/customers/users/', {
            'username': 'hashtest',
            'password': 'HashTest123!',
            'first_name': 'تشفير',
            'role': 'Collector',
        })
        user = User.objects.get(username='hashtest')
        self.assertTrue(user.check_password('HashTest123!'))
        self.assertNotEqual(user.password, 'HashTest123!')


class AuthenticatedDataAccessTests(TestCase):
    """Verify authenticated users can access data they need."""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='TestPass123!',
            first_name='مستخدم', last_name='عادي'
        )
        UserProfile.objects.create(user=self.user, role='Collector')
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_authenticated_user_can_list_customers(self):
        res = self.client.get('/api/v1/customers/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_authenticated_user_can_list_meters(self):
        res = self.client.get('/api/v1/meters/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_authenticated_user_can_list_invoices(self):
        res = self.client.get('/api/v1/billing/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_authenticated_user_can_list_payments(self):
        res = self.client.get('/api/v1/payments/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
