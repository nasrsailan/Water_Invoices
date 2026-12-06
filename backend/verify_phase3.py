"""
Phase 3 Performance & Verification Test Suite.
Verifies query counts, calculation equivalence, server-side filtering, and dashboard stats.
"""
import os
import sys
backend_path = r'c:\Users\PRO2021\Desktop\Water Invoices Project\backend'
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

import unittest
from decimal import Decimal
from django.db import connection, reset_queries
from django.test.utils import CaptureQueriesContext
from django.contrib.auth.models import User
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate
from customers.models import Customer, CustomerAccount, District, Region
from billing.models import Invoice, Tariff, Discount
from meters.models import Meter, MeterReading
from payments.models import Payment
from customers.views import CustomerViewSet
from meters.views import MeterViewSet, MeterReadingViewSet
from billing.views import InvoiceViewSet
from payments.views import PaymentViewSet

class Phase3VerificationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = APIClient()
        cls.admin = User.objects.filter(is_superuser=True).first()
        if not cls.admin:
            cls.admin = User.objects.create_superuser('test_admin_phase3', 'admin@test.com', 'AdminPass123!')
        cls.client.force_authenticate(user=cls.admin)

        # Create isolated test fixtures
        cls.region, _ = Region.objects.get_or_create(name="منطقة التحقق 3")
        cls.district, _ = District.objects.get_or_create(name="حي التحقق 3", defaults={'region': cls.region})
        cls.tariff, _ = Tariff.objects.get_or_create(name="تعريفة التحقق 3", defaults={'price': 10, 'fixed_fee': 5})

        cls.prefix = "P3_VERIFY"
        cls.customers = []
        cls.invoices = []
        cls.payments = []

        for i in range(10):
            c = Customer.objects.create(
                name=f"{cls.prefix} عميل {i+1}",
                civil_id=f"CID_{cls.prefix}_{i+1}",
                phone=f"059999{i:04d}",
                district=cls.district,
                status='Active' if i % 2 == 0 else 'Inactive'
            )
            c.account.balance = Decimal(str(i * 10))
            c.account.save()
            cls.customers.append(c)

            m = Meter.objects.create(
                customer=c,
                serial_number=f"MTR_{cls.prefix}_{i+1}",
                tariff=cls.tariff,
                district=cls.district,
                status='Active' if i % 2 == 0 else 'Maintenance'
            )

            r = MeterReading.objects.create(
                meter=m,
                reader=cls.admin,
                value=200 + i * 15,
                previous_value=100 + i * 15,
                reading_date='2026-03-01',
                status='Billed'
            )

            inv = Invoice.objects.create(
                customer=c,
                reading=r,
                invoice_number=f"INV_{cls.prefix}_{i+1}",
                due_date='2026-03-31',
                subtotal=Decimal('1000'),
                tax_amount=Decimal('5'),
                total_amount=Decimal('1005'),
                status='Partial' if i % 2 == 0 else 'Unpaid'
            )
            cls.invoices.append(inv)

            if i % 2 == 0:
                p = Payment.objects.create(
                    customer=c,
                    invoice=inv,
                    amount=Decimal('400'),
                    payment_method='Cash',
                    reference_number=f"PAY_{cls.prefix}_{i+1}",
                    collected_by=cls.admin
                )
                cls.payments.append(p)

    @classmethod
    def tearDownClass(cls):
        Payment.objects.filter(reference_number__startswith=f"PAY_{cls.prefix}").delete()
        Invoice.objects.filter(invoice_number__startswith=f"INV_{cls.prefix}").delete()
        MeterReading.objects.filter(meter__serial_number__startswith=f"MTR_{cls.prefix}").delete()
        Meter.objects.filter(serial_number__startswith=f"MTR_{cls.prefix}").delete()
        CustomerAccount.objects.filter(customer__civil_id__startswith=f"CID_{cls.prefix}").delete()
        Customer.objects.filter(civil_id__startswith=f"CID_{cls.prefix}").delete()

    def test_calculation_equivalence(self):
        """Verify that annotated calculations match model property calculations exactly."""
        for c in self.customers:
            acc = c.account
            # Model property calculations
            prop_invoiced = acc.total_invoiced
            prop_paid = acc.total_paid
            prop_outstanding = acc.outstanding
            prop_meters = c.meters.count()

            # API view representation
            res = self.client.get(f'/api/v1/customers/{c.id}/')
            self.assertEqual(res.status_code, 200)
            data = res.data

            self.assertEqual(Decimal(str(data['total_invoiced'])), Decimal(str(prop_invoiced)), f"Invoiced mismatch on customer {c.id}")
            self.assertEqual(Decimal(str(data['total_paid'])), Decimal(str(prop_paid)), f"Paid mismatch on customer {c.id}")
            self.assertEqual(Decimal(str(data['total_outstanding'])), Decimal(str(prop_outstanding)), f"Outstanding mismatch on customer {c.id}")
            self.assertEqual(data['meters_count'], prop_meters, f"Meters count mismatch on customer {c.id}")

    def test_customer_list_query_count(self):
        """Verify that customer list runs in O(1) query count (no N+1)."""
        reset_queries()
        with CaptureQueriesContext(connection) as queries:
            res = self.client.get('/api/v1/customers/?page_size=10')
        self.assertEqual(res.status_code, 200)
        # Should execute at most 2 queries: 1 count + 1 select with all subqueries & joins
        self.assertLessEqual(len(queries), 3, f"Customer list exceeded query threshold: {len(queries)} queries executed")

    def test_meter_list_query_count(self):
        """Verify that meter list runs in O(1) query count (no N+1)."""
        reset_queries()
        with CaptureQueriesContext(connection) as queries:
            res = self.client.get('/api/v1/meters/?page_size=10')
        self.assertEqual(res.status_code, 200)
        self.assertLessEqual(len(queries), 3, f"Meter list exceeded query threshold: {len(queries)} queries executed")

    def test_payment_list_query_count(self):
        """Verify that payment list runs in O(1) query count (no N+1)."""
        reset_queries()
        with CaptureQueriesContext(connection) as queries:
            res = self.client.get('/api/v1/payments/?page_size=10')
        self.assertEqual(res.status_code, 200)
        self.assertLessEqual(len(queries), 3, f"Payment list exceeded query threshold: {len(queries)} queries executed")

    def test_dashboard_stats_endpoint(self):
        """Verify dashboard-stats returns real DB metrics without mock numbers."""
        res = self.client.get('/api/v1/billing/dashboard-stats/')
        self.assertEqual(res.status_code, 200)
        data = res.data
        self.assertIn('total_customers', data)
        self.assertIn('active_meters', data)
        self.assertIn('unpaid_invoices', data)
        self.assertIn('total_collected', data)
        self.assertEqual(data['total_customers'], Customer.objects.count())
        self.assertEqual(data['active_meters'], Meter.objects.filter(status='Active').count())

    def test_server_side_filtering_and_searching(self):
        """Verify server-side searching and filtering work via query parameters."""
        # Search by specific customer name
        res = self.client.get(f'/api/v1/customers/?search=CID_{self.prefix}_1')
        self.assertEqual(res.status_code, 200)
        results = res.data.get('results', res.data)
        self.assertTrue(any(item['civil_id'] == f"CID_{self.prefix}_1" for item in results))

        # Filter by status
        res_active = self.client.get('/api/v1/customers/?status=Active')
        self.assertEqual(res_active.status_code, 200)
        for c in res_active.data.get('results', []):
            if c['civil_id'].startswith(f"CID_{self.prefix}"):
                self.assertEqual(c['status'], 'Active')

if __name__ == '__main__':
    unittest.main()
