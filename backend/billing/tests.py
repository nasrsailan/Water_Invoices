"""
اختبارات صحة الحسابات المالية وخدمات الفوترة (Billing Tests)
تغطي:
1. دقة حساب قيمة الفاتورة، سعر الوحدة، رسم الاشتراك، الخصومات، والإجمالي.
2. توحيد الفوترة الفردية والجماعية في BillingService.
3. التسوية الآلية للفاتورة من الرصيد الدائن للمشترك عند الإصدار.
4. سلامة توليد أرقام الفواتير والعدادات التسلسلية ومنع التعارض.
5. منع حذف الفواتير المسددة كلياً أو جزئياً.
6. سلامة قراءات العدادات ومنع إفساد القراءة الحالية أو تعديل القراءات المفوترة.
"""
from decimal import Decimal
from datetime import date
from django.test import TestCase
from django.core.exceptions import ValidationError
from django.contrib.auth.models import User
from customers.models import Customer, District, Region, CustomerAccount, UserProfile
from meters.models import Meter, MeterReading, generate_meter_serial
from billing.models import Invoice, Tariff, Discount, SystemSetting
from billing.services import BillingService
from payments.models import Payment


class InvoiceCalculationTests(TestCase):
    """اختبارات دقة الحسابات المالية والتقريب"""

    def setUp(self):
        self.tariff = Tariff.objects.create(name='سكني', price=Decimal('20'), fixed_fee=Decimal('50'))
        self.pct_discount = Discount.objects.create(name='خصم 10%', discount_type='Percentage', price=Decimal('10'))
        self.fixed_discount = Discount.objects.create(name='خصم 30 ريال', discount_type='Fixed', price=Decimal('30'))

    def test_basic_consumption_calculation(self):
        """حساب الاستهلاك الأساسي مع رسم الاشتراك بدون خصم"""
        res = BillingService.calculate_invoice_amounts(
            consumption=15,
            unit_price=self.tariff.price,
            subscription_fee=self.tariff.fixed_fee
        )
        # subtotal = 15 * 20 = 300
        # tax_amount (sub fee) = 50
        # total = 350
        self.assertEqual(res['subtotal'], Decimal('300'))
        self.assertEqual(res['tax_amount'], Decimal('50'))
        self.assertEqual(res['discount_amount'], Decimal('0'))
        self.assertEqual(res['total_amount'], Decimal('350'))

    def test_percentage_discount_calculation(self):
        """تطبيق الخصم النسبي على الاستهلاك الأساسي مع التقريب المالي"""
        res = BillingService.calculate_invoice_amounts(
            consumption=15,
            unit_price=Decimal('25'),
            subscription_fee=Decimal('50'),
            discount_obj=self.pct_discount
        )
        # subtotal = 15 * 25 = 375
        # discount = 375 * 10% = 37.5 -> تقرب إلى 38 (ROUND_HALF_UP)
        # total = 375 + 50 - 38 = 387
        self.assertEqual(res['subtotal'], Decimal('375'))
        self.assertEqual(res['discount_amount'], Decimal('38'))
        self.assertEqual(res['total_amount'], Decimal('387'))

    def test_fixed_discount_calculation(self):
        """تطبيق الخصم الثابت"""
        res = BillingService.calculate_invoice_amounts(
            consumption=10,
            unit_price=Decimal('20'),
            subscription_fee=Decimal('50'),
            discount_obj=self.fixed_discount
        )
        # subtotal = 200, fee = 50, discount = 30, total = 220
        self.assertEqual(res['discount_amount'], Decimal('30'))
        self.assertEqual(res['total_amount'], Decimal('220'))

    def test_discount_cannot_exceed_total_amount(self):
        """الخصم لا يجعل إجمالي الفاتورة سالباً أبداً"""
        huge_discount = Discount.objects.create(name='خصم ضخم', discount_type='Fixed', price=Decimal('1000'))
        res = BillingService.calculate_invoice_amounts(
            consumption=5,
            unit_price=Decimal('10'),
            subscription_fee=Decimal('20'),
            discount_obj=huge_discount
        )
        # subtotal = 50, fee = 20, total before disc = 70
        # discount capped at 70, total = 0
        self.assertEqual(res['total_amount'], Decimal('0'))
        self.assertEqual(res['discount_amount'], Decimal('70'))


class BillingServiceTests(TestCase):
    """اختبارات خدمة الفوترة الموحدة الفردية والجماعية"""

    def setUp(self):
        self.region = Region.objects.create(name='المنطقة الشمالية')
        self.district = District.objects.create(name='حي الأمل', region=self.region)
        self.customer1 = Customer.objects.create(name='مشترك 1', civil_id='1001', phone='0501', district=self.district)
        self.customer2 = Customer.objects.create(name='مشترك 2', civil_id='1002', phone='0502', district=self.district)
        
        self.tariff = Tariff.objects.create(name='عامة', price=Decimal('15'), fixed_fee=Decimal('40'), is_active=True)
        
        self.meter1 = Meter.objects.create(customer=self.customer1, district=self.district, tariff=self.tariff, current_reading=50)
        self.meter2 = Meter.objects.create(customer=self.customer2, district=self.district, tariff=self.tariff, current_reading=100)
        
        self.reading1 = MeterReading.objects.create(meter=self.meter1, reading_date=date(2026, 1, 1), value=80, previous_value=50)
        self.reading2 = MeterReading.objects.create(meter=self.meter2, reading_date=date(2026, 1, 1), value=140, previous_value=100)

    def test_single_invoice_creation(self):
        """إصدار فاتورة مفردة عبر الخدمة الموحدة"""
        invoice = BillingService.create_invoice_for_reading(self.reading1)
        self.reading1.refresh_from_db()
        
        # consumption = 30 * 15 = 450 + 40 = 490
        self.assertEqual(invoice.subtotal, Decimal('450'))
        self.assertEqual(invoice.tax_amount, Decimal('40'))
        self.assertEqual(invoice.total_amount, Decimal('490'))
        self.assertEqual(invoice.status, 'Unpaid')
        self.assertEqual(self.reading1.status, 'Billed')
        self.assertTrue(invoice.invoice_number.startswith('INV-'))

    def test_cannot_invoice_billed_reading(self):
        """محاولة إصدار فاتورة لقراءة مفوترة مسبقاً ترفض فوراً"""
        BillingService.create_invoice_for_reading(self.reading1)
        with self.assertRaises(ValidationError):
            BillingService.create_invoice_for_reading(self.reading1)

    def test_bulk_invoices_creation(self):
        """إصدار الفواتير الجماعية يعالج جميع القراءات غير المفوترة"""
        invoices, count = BillingService.bulk_create_invoices()
        self.assertEqual(count, 2)
        self.assertEqual(len(invoices), 2)
        
        self.reading1.refresh_from_db()
        self.reading2.refresh_from_db()
        self.assertEqual(self.reading1.status, 'Billed')
        self.assertEqual(self.reading2.status, 'Billed')
        
        # التأكد من تفرد أرقام الفواتير
        inv_numbers = [inv.invoice_number for inv in invoices]
        self.assertEqual(len(inv_numbers), len(set(inv_numbers)))

    def test_auto_settle_invoice_from_customer_credit_balance(self):
        """تسوية الفاتورة الجديدة آلياً إذا كان لدى المشترك رصيد دائن فائض مسبقاً"""
        account, _ = CustomerAccount.objects.get_or_create(customer=self.customer1)
        account.balance = Decimal('600')
        account.save()

        # الفاتورة قيمتها 490، والرصيد 600
        invoice = BillingService.create_invoice_for_reading(self.reading1)
        
        account.refresh_from_db()
        invoice.refresh_from_db()
        
        # أصبحت الفاتورة مسددة بالكامل آلياً
        self.assertEqual(invoice.status, 'Paid')
        self.assertEqual(invoice.remaining_amount, Decimal('0'))
        # خصم المبلغ من رصيد الحساب (600 - 490 = 110)
        self.assertEqual(account.balance, Decimal('110'))
        
        # التأكد من إنشاء سند Balance مرتبط
        bal_payment = invoice.payments.filter(payment_method='Balance').first()
        self.assertIsNotNone(bal_payment)
        self.assertEqual(bal_payment.amount, Decimal('490'))


class InvoiceLifecycleAndSafetyTests(TestCase):
    """اختبارات دورة حياة الفاتورة والأمان المالي"""

    def setUp(self):
        self.region = Region.objects.create(name='منطقة 1')
        self.district = District.objects.create(name='حي 1', region=self.region)
        self.customer = Customer.objects.create(name='عميل 1', civil_id='2001', phone='0511', district=self.district)
        self.tariff = Tariff.objects.create(name='عامة', price=Decimal('10'), fixed_fee=Decimal('20'), is_active=True)
        self.meter = Meter.objects.create(customer=self.customer, district=self.district, tariff=self.tariff, current_reading=0)
        self.reading = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=10, previous_value=0)
        self.invoice = BillingService.create_invoice_for_reading(self.reading)

    def test_sequential_invoice_number_generation(self):
        """توليد أرقام تسلسلية صحيحة بدون الاعتماد على id السجل"""
        num1 = BillingService.generate_invoice_number(year=2026)
        Invoice.objects.create(
            invoice_number=num1, customer=self.customer, due_date=date(2026, 2, 1), total_amount=Decimal('100')
        )
        num2 = BillingService.generate_invoice_number(year=2026)
        self.assertNotEqual(num1, num2)
        # الرقم التالي أكبر متسلسلاً بواحد
        seq1 = int(num1.split('-')[-1])
        seq2 = int(num2.split('-')[-1])
        self.assertEqual(seq2, seq1 + 1)

    def test_cannot_delete_invoice_with_payments(self):
        """منع حذف الفاتورة إذا كان قد تم سداد أي مبالغ لها"""
        Payment.objects.create(customer=self.customer, invoice=self.invoice, amount=Decimal('50'), payment_method='Cash')
        
        with self.assertRaises(ValidationError):
            self.invoice.delete()

        # أيضاً عبر QuerySet.delete()
        with self.assertRaises(ValidationError):
            Invoice.objects.filter(id=self.invoice.id).delete()

    def test_unpaid_invoice_deletion_reverts_reading_status(self):
        """حذف فاتورة غير مسددة يعيد حالة القراءة إلى Unsynced لتصبح قابلة للفوترة مجدداً"""
        self.reading.refresh_from_db()
        self.assertEqual(self.reading.status, 'Billed')
        
        self.invoice.delete()
        
        self.reading.refresh_from_db()
        self.assertEqual(self.reading.status, 'Unsynced')


class MeterReadingIntegrityTests(TestCase):
    """اختبارات سلامة قراءات العدادات ومنع إفساد القراءة الحالية"""

    def setUp(self):
        self.region = Region.objects.create(name='منطقة 1')
        self.district = District.objects.create(name='حي 1', region=self.region)
        self.customer = Customer.objects.create(name='عميل 2', civil_id='3001', phone='0522', district=self.district)
        self.tariff = Tariff.objects.create(name='عامة', price=Decimal('10'), fixed_fee=Decimal('20'), is_active=True)
        self.meter = Meter.objects.create(customer=self.customer, district=self.district, tariff=self.tariff, current_reading=0)

    def test_meter_serial_generation_is_independent_of_id(self):
        """توليد الرقم التسلسلي للعداد يعتمد على أعلى رقم فعلي وليس id"""
        m1 = Meter.objects.create(customer=self.customer, district=self.district)
        m2 = Meter.objects.create(customer=self.customer, district=self.district)
        s1 = int(m1.serial_number.replace('MTR-', ''))
        s2 = int(m2.serial_number.replace('MTR-', ''))
        self.assertEqual(s2, s1 + 1)

    def test_editing_older_reading_does_not_corrupt_current_reading(self):
        """تعديل قراءة قديمة لا يعيد قراءة العداد الحالية إلى الوراء"""
        r1 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=100, previous_value=0)
        self.meter.refresh_from_db()
        self.assertEqual(self.meter.current_reading, 100)

        r2 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 2, 1), value=250, previous_value=100)
        self.meter.refresh_from_db()
        self.assertEqual(self.meter.current_reading, 250)

        # تعديل القراءة القديمة (r1)
        r1.value = 110
        r1.save()

        # قراءة العداد الحالية يجب أن تبقى 250 (القراءة الأحدث)
        self.meter.refresh_from_db()
        self.assertEqual(self.meter.current_reading, 250)

    def test_deleting_reading_recalculates_current_reading(self):
        """حذف القراءة الأحدث يعيد القراءة الحالية للعداد إلى القراءة السابقة"""
        r1 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=100, previous_value=0)
        r2 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 2, 1), value=200, previous_value=100)
        self.meter.refresh_from_db()
        self.assertEqual(self.meter.current_reading, 200)

        r2.delete()
        self.meter.refresh_from_db()
        self.assertEqual(self.meter.current_reading, 100)

    def test_cannot_edit_or_delete_billed_reading(self):
        """منع تعديل أو حذف أي قراءة صدرت لها فاتورة"""
        r1 = MeterReading.objects.create(meter=self.meter, reading_date=date(2026, 1, 1), value=50, previous_value=0)
        BillingService.create_invoice_for_reading(r1)
        r1.refresh_from_db()

        # محاولة تعديل القيمة وحفظها
        r1.value = 60
        with self.assertRaises(ValidationError):
            r1.save()

        # محاولة الحذف
        with self.assertRaises(ValidationError):
            r1.delete()
