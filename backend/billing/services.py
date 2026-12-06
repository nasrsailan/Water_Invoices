"""
BillingService - خدمة الفوترة الموحدة
توحد منطق حساب الفاتورة، إصدار الفواتير الفردية والجماعية، إدارة الأرقام المتسلسلة،
والربط الآلي مع الأرصدة الدائنة للمشتركين ضمن معاملات ذرية آمنة.
"""
from decimal import Decimal, ROUND_HALF_UP
import re
from datetime import timedelta
from django.db import transaction, models
from django.utils import timezone
from django.core.exceptions import ValidationError
from .models import Invoice, SystemSetting, Tariff, Discount


class BillingService:

    @staticmethod
    def calculate_invoice_amounts(consumption, unit_price, subscription_fee, discount_obj=None, custom_discount_amount=None):
        """
        حساب المبالغ المالية للفاتورة بدقة Decimal والتقريب المالي الموحد (ROUND_HALF_UP).
        قاعدة العمل:
        - الاستهلاك الأساسي = الاستهلاك * سعر الوحدة
        - رسم الاشتراك / الصيانة الثابت يضاف دون خصم
        - الخصم يطبق على الاستهلاك الأساسي (إذا كان نسبة مئوية) أو كمبلغ إجمالي ثابت
        - الإجمالي = max(0, الأساسي + رسم الاشتراك - الخصم)
        """
        consumption_dec = Decimal(str(consumption or 0))
        unit_price_dec = Decimal(str(unit_price or 0))
        sub_fee_dec = Decimal(str(subscription_fee or 0))

        subtotal = (consumption_dec * unit_price_dec).quantize(Decimal('1'), rounding=ROUND_HALF_UP)
        tax_amount = sub_fee_dec.quantize(Decimal('1'), rounding=ROUND_HALF_UP)

        discount_amount = Decimal('0')
        if custom_discount_amount not in (None, ''):
            discount_amount = Decimal(str(custom_discount_amount))
        elif discount_obj:
            disc_val = Decimal(str(discount_obj.price or 0))
            if discount_obj.discount_type == 'Percentage':
                discount_amount = (subtotal * disc_val / Decimal('100'))
            else:
                discount_amount = disc_val

        discount_amount = discount_amount.quantize(Decimal('1'), rounding=ROUND_HALF_UP)
        
        # لا يجوز أن يتجاوز الخصم قيمة الفاتورة الإجمالية
        total_before_discount = subtotal + tax_amount
        if discount_amount > total_before_discount:
            discount_amount = total_before_discount

        total_amount = max(Decimal('0'), total_before_discount - discount_amount)

        return {
            'subtotal': subtotal,
            'tax_amount': tax_amount,
            'discount_amount': discount_amount,
            'total_amount': total_amount
        }

    @staticmethod
    def calculate_previous_arrears(customer_id, invoice_id=None, issue_date=None):
        """
        حساب المتأخرات السابقة لفواتير المشترك غير المسددة الصادرة قبل الفاتورة المحددة.
        """
        if not customer_id or not invoice_id:
            return 0.0

        prev_invoices = Invoice.objects.filter(
            customer_id=customer_id
        ).exclude(id=invoice_id).exclude(status__in=['Cancelled', 'Paid'])

        if issue_date:
            prev_invoices = prev_invoices.filter(
                models.Q(issue_date__lt=issue_date) |
                (models.Q(issue_date=issue_date) & models.Q(id__lt=invoice_id))
            )
        else:
            prev_invoices = prev_invoices.filter(id__lt=invoice_id)

        prev_invoice_ids = list(prev_invoices.values_list('id', flat=True))
        if not prev_invoice_ids:
            return 0.0

        from payments.models import Payment
        prev_totals = prev_invoices.aggregate(s=models.Sum('total_amount'))['s'] or Decimal('0')
        prev_payments = Payment.objects.filter(invoice_id__in=prev_invoice_ids).aggregate(s=models.Sum('amount'))['s'] or Decimal('0')
        total_arrears = max(prev_totals - prev_payments, Decimal('0'))
        return float(total_arrears)

    @staticmethod
    def generate_invoice_number(year=None):
        """
        توليد رقم فاتورة تسلسلي فريد بصيغة INV-YYYY-NNNNNN
        يعتمد على أعلى رقم تسلسلي مسجل في السنة المحددة لمنع التعارض والقفزات غير المبررة.
        """
        if year is None:
            year = timezone.now().year

        prefix = f'INV-{year}-'
        existing_numbers = Invoice.objects.filter(
            invoice_number__startswith=prefix
        ).values_list('invoice_number', flat=True)

        max_seq = 0
        pattern = re.compile(rf'^INV-{year}-(\d+)$')
        for num in existing_numbers:
            match = pattern.match(num)
            if match:
                try:
                    seq = int(match.group(1))
                    if seq > max_seq:
                        max_seq = seq
                except ValueError:
                    pass

        next_seq = max_seq + 1
        return f'{prefix}{next_seq:06d}'

    @classmethod
    def create_invoice_for_reading(
        cls,
        reading,
        override_unit_price=None,
        override_sub_fee=None,
        discount_id=None,
        custom_discount_amount=None,
        due_days=None,
        auto_apply_balance=True
    ):
        """
        إصدار فاتورة مفردة لقراءة عداد محددة ضمن معاملة ذرية.
        - التحقق من ربط العداد بمشترك
        - التحقق من عدم فوترة القراءة مسبقاً
        - حساب المبالغ بدقة
        - تحديث حالة القراءة إلى Billed
        - تسوية الفاتورة تلقائياً من الرصيد الدائن إن وجد
        """
        from meters.models import MeterReading

        with transaction.atomic():
            # قفل سجل القراءة لمنع الإصدار المتزامن
            locked_reading = MeterReading.objects.select_for_update().select_related(
                'meter', 'meter__customer', 'meter__tariff'
            ).get(pk=reading.pk)

            if not locked_reading.meter or not locked_reading.meter.customer:
                raise ValidationError('لا يمكن إصدار فاتورة لعداد غير مرتبط بمشترك.')

            if locked_reading.status == 'Billed' or (hasattr(locked_reading, 'invoice') and locked_reading.invoice):
                inv_num = locked_reading.invoice.invoice_number if (hasattr(locked_reading, 'invoice') and locked_reading.invoice) else ''
                raise ValidationError(f'تم إصدار فاتورة لهذه القراءة مسبقاً برقم {inv_num}.')

            customer = locked_reading.meter.customer
            setting = SystemSetting.get_settings()
            default_tariff = Tariff.objects.filter(is_active=True).first()
            meter_tariff = locked_reading.meter.tariff or default_tariff

            # تحديد سعر الوحدة
            if override_unit_price not in (None, '', 0, '0'):
                unit_price = Decimal(str(override_unit_price))
            else:
                unit_price = Decimal(str(meter_tariff.price)) if meter_tariff else Decimal('0')

            # تحديد رسم الاشتراك
            if override_sub_fee not in (None, ''):
                sub_fee = Decimal(str(override_sub_fee))
            else:
                sub_fee = Decimal(str(meter_tariff.fixed_fee)) if meter_tariff else Decimal('0')

            # تحديد الخصم
            discount_obj = None
            if discount_id:
                discount_obj = Discount.objects.filter(id=discount_id).first()

            amounts = cls.calculate_invoice_amounts(
                consumption=locked_reading.consumption,
                unit_price=unit_price,
                subscription_fee=sub_fee,
                discount_obj=discount_obj,
                custom_discount_amount=custom_discount_amount
            )

            # تحديد تاريخ الاستحقاق
            effective_due_days = due_days or setting.due_days or 30
            due_date = timezone.now().date() + timedelta(days=effective_due_days)

            # توليد رقم الفاتورة
            invoice_no = cls.generate_invoice_number()

            invoice = Invoice.objects.create(
                invoice_number=invoice_no,
                customer=customer,
                reading=locked_reading,
                discount=discount_obj,
                discount_amount=amounts['discount_amount'],
                subtotal=amounts['subtotal'],
                tax_amount=amounts['tax_amount'],
                total_amount=amounts['total_amount'],
                due_date=due_date,
                status='Unpaid'
            )

            # تحديث حالة القراءة إلى Billed
            locked_reading.status = 'Billed'
            locked_reading.save(update_fields=['status'])

            # التسوية الآلية من الرصيد الدائن للمشترك إن وجد
            if auto_apply_balance and amounts['total_amount'] > 0:
                from payments.services import PaymentService
                PaymentService.apply_balance_to_invoices(customer=customer)
                invoice.refresh_from_db()

            return invoice

    @classmethod
    def bulk_create_invoices(
        cls,
        override_unit_price=None,
        override_sub_fee=None,
        discount_id=None,
        custom_discount_amount=None,
        due_days=None
    ):
        """
        إصدار فواتير جماعية لجميع القراءات غير المفوترة ضمن معاملة ذرية موحدة.
        """
        from meters.models import MeterReading

        with transaction.atomic():
            unsynced_readings = MeterReading.objects.filter(
                status='Unsynced',
                meter__customer__isnull=False,
                invoice__isnull=True
            ).select_related('meter', 'meter__tariff', 'meter__customer').order_by('reading_date', 'id')

            if not unsynced_readings.exists():
                return [], 0

            created_invoices = []
            for reading in list(unsynced_readings):
                inv = cls.create_invoice_for_reading(
                    reading=reading,
                    override_unit_price=override_unit_price,
                    override_sub_fee=override_sub_fee,
                    discount_id=discount_id,
                    custom_discount_amount=custom_discount_amount,
                    due_days=due_days,
                    auto_apply_balance=True
                )
                created_invoices.append(inv)

            return created_invoices, len(created_invoices)
