"""
اختبارات واجهة برمجة تطبيقات العدادات والقراءات (Meters & Readings API Tests)
تغطي:
1. استدعاء API لإنشاء الفاتورة الفردية والجماعية.
2. التحقق من حماية القراءات المفوترة من التعديل أو الحذف عبر API.
3. التحقق من القراءة السابقة والاستهلاك.
"""
from decimal import Decimal
from datetime import date
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from django.contrib.auth.models import User
from customers.models import Customer, District, Region, UserProfile
from meters.models import Meter, MeterReading
from billing.models import Tariff


class MeterReadingAPITests(TestCase):

    def setUp(self):
        self.admin = User.objects.create_superuser('admin_mtr', 'admin@mtr.com', 'Admin123!')
        UserProfile.objects.create(user=self.admin, role='Admin')
        self.client = APIClient()
        self.client.force_authenticate(user=self.admin)

        self.region = Region.objects.create(name='المنطقة الغربية')
        self.district = District.objects.create(name='حي النور', region=self.region)
        self.customer = Customer.objects.create(name='مشترك العداد', civil_id='7001', phone='0577', district=self.district)
        self.tariff = Tariff.objects.create(name='سكني', price=Decimal('10'), fixed_fee=Decimal('20'), is_active=True)
        self.meter = Meter.objects.create(customer=self.customer, district=self.district, tariff=self.tariff, current_reading=0)

    def test_create_invoice_api_endpoint(self):
        """نقطة نهاية create_invoice تصدر الفاتورة وتحدث حالة القراءة"""
        reading = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=30, previous_value=0)
        res = self.client.post(f'/api/v1/meters/readings/{reading.id}/create_invoice/', {
            'unit_price': '10',
            'subscription_fee': '20'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('invoice_number', res.data)
        
        reading.refresh_from_db()
        self.assertEqual(reading.status, 'Billed')

    def test_bulk_create_invoices_api_endpoint(self):
        """نقطة نهاية bulk_create_invoices تصدر فواتير لجميع القراءات غير المفوترة"""
        r1 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=20, previous_value=0)
        res = self.client.post('/api/v1/meters/readings/bulk_create_invoices/', {
            'unit_price': '10',
            'subscription_fee': '20'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('تم إصدار 1 فاتورة بنجاح', res.data['message'])

    def test_cannot_delete_billed_reading_via_api(self):
        """الـ API يرفض حذف قراءة مفوترة مع رمز 400 ورسالة واضحة"""
        reading = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=30, previous_value=0)
        # إصدار فاتورة
        self.client.post(f'/api/v1/meters/readings/{reading.id}/create_invoice/')

        # محاولة حذف القراءة
        res = self.client.delete(f'/api/v1/meters/readings/{reading.id}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('لا يمكن حذف قراءة تم إصدار فاتورة لها بالفعل', res.data['detail'])

    def test_cannot_modify_billed_reading_via_api(self):
        """الـ API يرفض تعديل قيمة قراءة مفوترة"""
        reading = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=30, previous_value=0)
        self.client.post(f'/api/v1/meters/readings/{reading.id}/create_invoice/')

        # محاولة تعديل القيمة
        res = self.client.patch(f'/api/v1/meters/readings/{reading.id}/', {'value': 40})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
