from decimal import Decimal
from django.db import models, transaction
from django.contrib.auth.models import User
from billing.models import Invoice
from customers.models import Customer


class PaymentQuerySet(models.QuerySet):
    def delete(self):
        with transaction.atomic():
            count = 0
            for payment in list(self.select_for_update()):
                payment.delete()
                count += 1
            return count, {'payments.Payment': count}


class Payment(models.Model):
    METHOD_CHOICES = [
        ('Cash', 'نقداً'),
        ('Bank Transfer', 'تحويل بنكي / إيداع'),
        ('Credit Card', 'بطاقة دفع إلكتروني'),
        ('Check', 'شيك'),
        ('Balance', 'خصم من الرصيد الدائن'),
    ]
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='all_payments', null=True, verbose_name="المشترك")
    invoice = models.ForeignKey(Invoice, on_delete=models.SET_NULL, null=True, blank=True, related_name='payments', verbose_name="الفاتورة")
    amount = models.DecimalField(max_digits=12, decimal_places=0, verbose_name="المبلغ المدفوع")
    payment_method = models.CharField(max_length=50, choices=METHOD_CHOICES, default='Cash', db_index=True, verbose_name="طريقة السداد")
    payment_date = models.DateField(auto_now_add=True, db_index=True, verbose_name="تاريخ السداد")
    collected_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='collected_payments', verbose_name="المحصل المسؤول")
    reference_number = models.CharField(max_length=100, blank=True, null=True, verbose_name="الرقم المرجعي / رقم السند")
    idempotency_key = models.CharField(max_length=100, blank=True, null=True, unique=True, db_index=True, verbose_name="مفتاح منع التكرار")
    source_payment = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='derived_payments',
        verbose_name="السند الأصلي المصدري"
    )
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")
    created_at = models.DateTimeField(auto_now_add=True, null=True, verbose_name="وقت الإنشاء الفعلي")

    objects = PaymentQuerySet.as_manager()

    def _get_account(self, customer):
        from .services import PaymentService
        return PaymentService.get_or_create_locked_account(customer)

    @classmethod
    def apply_balance_to_invoices(cls, customer, account=None, source_payment=None):
        """توزيع الرصيد الفائض للمشترك لسداد الفواتير غير المسددة حسب الأقدمية (FIFO)"""
        from .services import PaymentService
        return PaymentService.apply_balance_to_invoices(customer, account=account, source_payment=source_payment)

    @classmethod
    def reclaim_deficit_from_balance_payments(cls, customer, deficit):
        """استرداد العجز المالي بالتعاقب العكسي (LIFO) من أحدث سندات السداد من الرصيد"""
        from .services import PaymentService
        return PaymentService.reclaim_deficit_from_balance_payments(customer, deficit)

    @staticmethod
    def _recalc_invoice_status(inv):
        """إعادة حساب وتحديث حالة الفاتورة"""
        from .services import PaymentService
        return PaymentService.recalculate_invoice_status(inv)

    def save(self, *args, **kwargs):
        is_new = not self.pk
        if not self.customer and self.invoice:
            self.customer = self.invoice.customer

        with transaction.atomic():
            super().save(*args, **kwargs)
            from .services import PaymentService
            PaymentService.process_payment_save(self, is_new=is_new)

    def delete(self, *args, refund_to_balance=True, **kwargs):
        from .services import PaymentService
        return PaymentService.process_payment_delete(self, refund_to_balance=refund_to_balance, *args, **kwargs)

    def __str__(self):
        inv_str = f"للفاتورة {self.invoice.invoice_number}" if self.invoice else "إيداع في الحساب"
        return f"سند قبض #{self.id} بمبلغ {self.amount} {inv_str}"

    class Meta:
        verbose_name = "سند قبض / دفعة"
        verbose_name_plural = "سندات القبض والمدفوعات"
        ordering = ['-payment_date', '-id']
        indexes = [
            models.Index(fields=['customer', 'payment_method']),
        ]
