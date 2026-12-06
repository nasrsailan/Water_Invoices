"""
اختبارات صحة السندات والمدفوعات والأرصدة الدائنة (Payment Tests)
تغطي:
1. دورة حياة السداد: السداد الكامل، الجزئي، والفائض المرحل للرصيد الدائن.
2. التوزيع الآلي للفائض على الفواتير غير المسددة حسب الأقدمية (FIFO).
3. إلغاء/حذف السندات وإعادة فتح الفواتير ومعالجة الرصيد الدائن.
4. استرداد العجز المالي بالتعاقب العكسي (LIFO) عند حذف سند تم إنفاق فائضه.
5. منع حذف سندات Balance المستقلة.
6. سلامة الحذف الجماعي QuerySet.delete().
7. منع تكرار الدفعات واستخدام مفتاح Idempotency.
8. منع تعديل الحقول المالية الحساسة في السندات المعتمدة.
"""
from decimal import Decimal
from datetime import date
from django.test import TestCase
from django.core.exceptions import ValidationError
from rest_framework.test import APIClient
from rest_framework import status
from django.contrib.auth.models import User
from customers.models import Customer, District, Region, CustomerAccount, UserProfile
from meters.models import Meter, MeterReading
from billing.models import Invoice, Tariff
from billing.services import BillingService
from payments.models import Payment


class PaymentLifecycleTests(TestCase):
    """اختبارات دورة حياة السداد والتحصيلات"""

    def setUp(self):
        self.region = Region.objects.create(name='منطقة السداد')
        self.district = District.objects.create(name='حي الدفع', region=self.region)
        self.customer = Customer.objects.create(name='عميل السداد', civil_id='4001', phone='0544', district=self.district)
        self.tariff = Tariff.objects.create(name='عامة', price=Decimal('10'), fixed_fee=Decimal('20'), is_active=True)
        self.meter = Meter.objects.create(customer=self.customer, district=self.district, tariff=self.tariff, current_reading=0)
        
        # إنشاء فاتورة بقيمة 120 ريال (استهلاك 10 * 10 + 20)
        r = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=10, previous_value=0)
        self.invoice = BillingService.create_invoice_for_reading(r)
        self.assertEqual(self.invoice.total_amount, Decimal('120'))

    def test_full_payment(self):
        """سداد الفاتورة بالكامل في دفعة واحدة"""
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('120'), payment_method='Cash')
        
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Paid')
        self.assertEqual(self.invoice.remaining_amount, Decimal('0'))
        
        acc = CustomerAccount.objects.get(customer=self.customer)
        self.assertEqual(acc.balance, Decimal('0'))

    def test_partial_payment(self):
        """سداد جزئي وتحديث الحالة إلى Partial مع الحفاظ على المبلغ المتبقي"""
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('50'), payment_method='Cash')
        
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Partial')
        self.assertEqual(self.invoice.remaining_amount, Decimal('70'))

        # سداد الجزء المتبقي (70 ريال)
        p2 = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('70'), payment_method='Cash')
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Paid')
        self.assertEqual(self.invoice.remaining_amount, Decimal('0'))

    def test_overpayment_creates_surplus_in_account_balance(self):
        """سداد مبلغ زائد عن الفاتورة يرحل الفائض تلقائياً كرصيد دائن للمشترك"""
        # الفاتورة قيمتها 120، المشترك يدفع 200
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('200'), payment_method='Cash')
        
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Paid')
        self.assertEqual(self.invoice.remaining_amount, Decimal('0'))
        
        acc = CustomerAccount.objects.get(customer=self.customer)
        # الفائض 80 ريال
        self.assertEqual(acc.balance, Decimal('80'))

    def test_overpayment_cascades_to_other_unpaid_invoices(self):
        """الفائض المرحل يسدد تلقائياً الفواتير الأخرى غير المسددة للمشترك مع ربط السند المصدري"""
        # إنشاء فاتورة ثانية للمشترك بقيمة 60 ريال
        r2 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 2, 1), value=14, previous_value=10)
        # consumption = 4 * 10 = 40 + 20 = 60
        inv2 = BillingService.create_invoice_for_reading(r2, auto_apply_balance=False)
        self.assertEqual(inv2.total_amount, Decimal('60'))
        self.assertEqual(inv2.status, 'Unpaid')

        # سداد 200 ريال للفاتورة الأولى (120 للفاتورة 1 + فائض 80)
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('200'), payment_method='Cash')

        self.invoice.refresh_from_db()
        inv2.refresh_from_db()
        acc = CustomerAccount.objects.get(customer=self.customer)

        self.assertEqual(self.invoice.status, 'Paid')
        # الفاتورة الثانية سُددت بالكامل من الفائض
        self.assertEqual(inv2.status, 'Paid')
        self.assertEqual(inv2.remaining_amount, Decimal('0'))
        # الرصيد المتبقي = 80 - 60 = 20
        self.assertEqual(acc.balance, Decimal('20'))

        # التأكد من وجود سند مشتق مرتبط بالسند الأصلي
        derived_payment = p.derived_payments.first()
        self.assertIsNotNone(derived_payment)
        self.assertEqual(derived_payment.amount, Decimal('60'))
        self.assertEqual(derived_payment.invoice, inv2)
        self.assertEqual(derived_payment.payment_method, 'Balance')

    def test_general_deposit_without_invoice(self):
        """إيداع حر في حساب المشترك يوزع تلقائياً على فواتيره المستحقة"""
        p = Payment.objects.create(customer=self.customer, invoice=None, amount=Decimal('150'), payment_method='Bank Transfer')
        
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Paid')
        self.assertEqual(self.invoice.remaining_amount, Decimal('0'))
        
        acc = CustomerAccount.objects.get(customer=self.customer)
        # 150 - 120 = 30 متبقية في الرصيد
        self.assertEqual(acc.balance, Decimal('30'))


class PaymentCancellationTests(TestCase):
    """اختبارات إلغاء وحذف سندات السداد وإعادة تسوية الأرصدة"""

    def setUp(self):
        self.region = Region.objects.create(name='منطقة الإلغاء')
        self.district = District.objects.create(name='حي الإلغاء', region=self.region)
        self.customer = Customer.objects.create(name='عميل الإلغاء', civil_id='5001', phone='0555', district=self.district)
        self.tariff = Tariff.objects.create(name='عامة', price=Decimal('10'), fixed_fee=Decimal('20'), is_active=True)
        self.meter = Meter.objects.create(customer=self.customer, district=self.district, tariff=self.tariff, current_reading=0)
        
        r = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=10, previous_value=0)
        self.invoice = BillingService.create_invoice_for_reading(r)

    def test_cancelling_exact_payment_reverts_invoice(self):
        """حذف سند سداد كامل يعيد الفاتورة إلى Unpaid"""
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('120'), payment_method='Cash')
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Paid')

        p.delete()
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Unpaid')
        self.assertEqual(self.invoice.remaining_amount, Decimal('120'))

    def test_cancelling_overpayment_reverts_derived_payments_and_balance(self):
        """حذف سند فيه فائض تم توزيعه على فواتير أخرى يعيد فتح كل الفواتير ويصفر الرصيد الدائن"""
        r2 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 2, 1), value=14, previous_value=10)
        inv2 = BillingService.create_invoice_for_reading(r2, auto_apply_balance=False)

        # سداد 200 ريال للفاتورة الأولى (سدد 1 وسدد 2 بفائض 80 وتبقى 20)
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('200'), payment_method='Cash')
        
        acc = CustomerAccount.objects.get(customer=self.customer)
        self.assertEqual(acc.balance, Decimal('20'))
        inv2.refresh_from_db()
        self.assertEqual(inv2.status, 'Paid')

        # حذف السند الأصلي
        p.delete()

        self.invoice.refresh_from_db()
        inv2.refresh_from_db()
        acc.refresh_from_db()

        # كِلا الفاتورتين تعودان إلى Unpaid
        self.assertEqual(self.invoice.status, 'Unpaid')
        self.assertEqual(inv2.status, 'Unpaid')
        # الرصيد يعود إلى 0
        self.assertEqual(acc.balance, Decimal('0'))

    def test_lifo_deficit_reclamation_when_balance_already_spent(self):
        """استرداد العجز المالي بالتعاقب العكسي (LIFO) عند حذف إيداع تم استهلاك مبالغه"""
        # إيداع 100 ريال في الحساب
        p1 = Payment.objects.create(customer=self.customer, invoice=None, amount=Decimal('100'), payment_method='Cash')
        # سُدد 100 ريال للفاتورة (بقيت 20 غير مسددة)
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Partial')
        self.assertEqual(self.invoice.remaining_amount, Decimal('20'))

        # حذف إيداع الـ 100 ريال
        p1.delete()

        self.invoice.refresh_from_db()
        acc = CustomerAccount.objects.get(customer=self.customer)
        # الفاتورة تعود غير مسددة بالكامل (120) ورصيد الحساب 0
        self.assertEqual(self.invoice.status, 'Unpaid')
        self.assertEqual(self.invoice.remaining_amount, Decimal('120'))
        self.assertEqual(acc.balance, Decimal('0'))

    def test_cannot_delete_balance_payment_directly_via_api(self):
        """منع حذف سند Balance المشتق بشكل مباشر عبر الـ API"""
        Payment.objects.create(customer=self.customer, invoice=None, amount=Decimal('100'), payment_method='Cash')
        bal_payment = Payment.objects.filter(payment_method='Balance').first()
        self.assertIsNotNone(bal_payment)

        admin = User.objects.create_superuser('admin_user', 'admin@test.com', 'AdminPass123!')
        UserProfile.objects.create(user=admin, role='Admin')
        client = APIClient()
        client.force_authenticate(user=admin)

        res = client.delete(f'/api/v1/payments/{bal_payment.id}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('لا يمكن حذف سندات السداد الآلي', res.data['detail'])


class FinancialConcurrencyAndSafetyTests(TestCase):
    """اختبارات التزامن، منع التكرار، والحذف الجماعي الآمن"""

    def setUp(self):
        self.admin = User.objects.create_superuser('admin_test', 'admin@t.com', 'Admin123!')
        UserProfile.objects.create(user=self.admin, role='Admin')
        self.client = APIClient()
        self.client.force_authenticate(user=self.admin)

        self.region = Region.objects.create(name='منطقة الأمان')
        self.district = District.objects.create(name='حي الأمان', region=self.region)
        self.customer = Customer.objects.create(name='عميل الأمان', civil_id='6001', phone='0566', district=self.district)
        self.tariff = Tariff.objects.create(name='عامة', price=Decimal('10'), fixed_fee=Decimal('20'), is_active=True)
        self.meter = Meter.objects.create(customer=self.customer, district=self.district, tariff=self.tariff, current_reading=0)
        
        r = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=10, previous_value=0)
        self.invoice = BillingService.create_invoice_for_reading(r)

    def test_idempotency_key_prevents_duplicate_payments(self):
        """استخدام Idempotency Key يمنع تكرار إنشاء السند ويعيد نفس السند السابق"""
        key = 'unique-tx-uuid-12345'
        payload = {
            'customer': self.customer.id,
            'invoice': self.invoice.id,
            'amount': '120',
            'payment_method': 'Cash',
            'idempotency_key': key,
        }

        # الطلب الأول
        res1 = self.client.post('/api/v1/payments/', payload)
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        payment_id1 = res1.data['id']

        # الطلب الثاني بنفس المفتاح
        res2 = self.client.post('/api/v1/payments/', payload)
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.data['id'], payment_id1)

        # التأكد من وجود سجل واحد فقط في قاعدة البيانات
        self.assertEqual(Payment.objects.filter(idempotency_key=key).count(), 1)

    def test_rapid_duplicate_submission_protection(self):
        """منع إنشاء دفعتين متطابقتين للعميل والفاتورة والمبلغ خلال 5 ثوانٍ عند النقر المزدوج"""
        payload = {
            'customer': self.customer.id,
            'invoice': self.invoice.id,
            'amount': '60',
            'payment_method': 'Cash',
        }

        # الطلب الأول
        res1 = self.client.post('/api/v1/payments/', payload)
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)

        # الطلب الثاني مباشرة بنفس المعايير
        res2 = self.client.post('/api/v1/payments/', payload)
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.data['id'], res1.data['id'])

    def test_cannot_modify_financial_fields_of_existing_payment(self):
        """منع تعديل المبلغ أو العميل أو الفاتورة أو طريقة السداد في سند معتمد"""
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('120'), payment_method='Cash')

        # محاولة تعديل المبلغ
        res = self.client.put(f'/api/v1/payments/{p.id}/', {
            'customer': self.customer.id,
            'invoice': self.invoice.id,
            'amount': '200',
            'payment_method': 'Cash'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('amount', res.data)

    def test_queryset_bulk_delete_maintains_financial_integrity(self):
        """الحذف الجماعي عبر QuerySet.delete ينفذ منطق الحذف المالي بالكامل"""
        p = Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('120'), payment_method='Cash')
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Paid')

        # تنفيذ bulk delete عبر QuerySet
        Payment.objects.filter(id=p.id).delete()

        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, 'Unpaid')
        self.assertEqual(self.invoice.remaining_amount, Decimal('120'))
