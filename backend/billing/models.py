from decimal import Decimal
from django.core.exceptions import ValidationError
from django.db import models, transaction
from django.utils import timezone


class Tariff(models.Model):
    """التعريفات السعرية لاستهلاك المياه"""
    name = models.CharField(max_length=100, verbose_name="اسم التعريفة")
    price = models.DecimalField(max_digits=10, decimal_places=0, default=0, verbose_name="سعر المتر المكعب")
    fixed_fee = models.DecimalField(max_digits=10, decimal_places=0, default=0, verbose_name="رسوم اشتراك / صيانة ثابتة")
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")
    is_active = models.BooleanField(default=True, verbose_name="نشط")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.price} ريال)"

    class Meta:
        verbose_name = "التعريفة السعرية"
        verbose_name_plural = "التعريفات السعرية"


class Discount(models.Model):
    """الخصومات والتخفيضات"""
    TYPE_CHOICES = [
        ('Fixed', 'مبلغ ثابت'),
        ('Percentage', 'نسبة مئوية'),
    ]
    name = models.CharField(max_length=100, verbose_name="اسم الخصم")
    discount_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='Fixed', verbose_name="نوع الخصم")
    price = models.DecimalField(max_digits=10, decimal_places=0, default=0, verbose_name="قيمة الخصم")
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")
    is_active = models.BooleanField(default=True, verbose_name="نشط")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} - {self.price}"

    class Meta:
        verbose_name = "الخصم"
        verbose_name_plural = "الخصومات"


class ServiceModel(models.Model):
    """نماذج الخدمات الإضافية المتاحة"""
    STATUS_CHOICES = [
        ('Active', 'Active'),
        ('Inactive', 'Inactive'),
    ]
    name = models.CharField(max_length=100, verbose_name="اسم الخدمة")
    service_price = models.DecimalField(max_digits=10, decimal_places=0, default=0, verbose_name="سعر الخدمة")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Active', verbose_name="الحالة")
    template = models.TextField(blank=True, null=True, verbose_name="نموذج الخدمة")
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")

    def __str__(self):
        return f"{self.name} ({self.service_price} ريال)"

    class Meta:
        verbose_name = "نموذج الخدمة"
        verbose_name_plural = "نماذج الخدمات"


class Service(models.Model):
    """طلبات الخدمات الإضافية للمشتركين"""
    STATUS_CHOICES = [
        ('Pending', 'قيد التنفيذ'),
        ('Completed', 'مكتمل'),
        ('Cancelled', 'ملغي'),
    ]
    customer = models.ForeignKey('customers.Customer', on_delete=models.CASCADE, related_name='services', verbose_name="المشترك")
    service_model = models.ForeignKey(ServiceModel, on_delete=models.CASCADE, related_name='services', verbose_name="الخدمة")
    date_requested = models.DateField(auto_now_add=True, verbose_name="تاريخ الطلب")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending', verbose_name="الحالة")
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")

    def __str__(self):
        return f"خدمة {self.service_model.name} للمشترك {self.customer.name}"

    class Meta:
        verbose_name = "خدمة المشترك"
        verbose_name_plural = "خدمات المشتركين"


class SystemSetting(models.Model):
    company_name = models.CharField(max_length=255, default='الإدارة العامة لتوزيع وفوترة المياه')
    owner_name = models.CharField(max_length=255, blank=True, null=True, verbose_name="اسم المالك")
    phone = models.CharField(max_length=50, blank=True, null=True, verbose_name="رقم الهاتف")
    email = models.EmailField(blank=True, null=True, verbose_name="البريد الإلكتروني")
    address = models.TextField(blank=True, null=True, verbose_name="العنوان")
    tax_number = models.CharField(max_length=100, blank=True, null=True)
    due_days = models.IntegerField(default=30)
    invoice_footer = models.TextField(blank=True, default='شكراً لتعاونكم في ترشيد استهلاك المياه والمحافظة على الموارد الطبيعية.')
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_settings(cls):
        setting, _ = cls.objects.get_or_create(id=1)
        return setting

    def __str__(self):
        return self.company_name

    class Meta:
        verbose_name = "إعدادات النظام"
        verbose_name_plural = "إعدادات النظام"



class InvoiceQuerySet(models.QuerySet):
    def delete(self):
        with transaction.atomic():
            count = 0
            for inv in list(self.select_for_update()):
                inv.delete()
                count += 1
            return count, {'billing.Invoice': count}


class Invoice(models.Model):
    STATUS_CHOICES = [
        ('Unpaid', 'Unpaid'),
        ('Partial', 'Partial'),
        ('Paid', 'Paid'),
        ('Cancelled', 'Cancelled'),
    ]
    invoice_number = models.CharField(max_length=50, unique=True, blank=True)
    customer = models.ForeignKey('customers.Customer', on_delete=models.CASCADE, related_name='invoices')
    reading = models.OneToOneField('meters.MeterReading', on_delete=models.SET_NULL, null=True, blank=True, related_name='invoice')
    discount = models.ForeignKey(Discount, on_delete=models.SET_NULL, null=True, blank=True, related_name='invoices')
    discount_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0, verbose_name="مبلغ الخصم")
    issue_date = models.DateField(auto_now_add=True, db_index=True)
    due_date = models.DateField(db_index=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=0, default=0, verbose_name="المبلغ الأساسي")
    tax_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0, verbose_name="رسوم الاشتراك")
    total_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0, verbose_name="المبلغ الإجمالي")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Unpaid', db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = InvoiceQuerySet.as_manager()

    def save(self, *args, **kwargs):
        if not self.invoice_number:
            from .services import BillingService
            self.invoice_number = BillingService.generate_invoice_number()
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        # 1. منع حذف فاتورة مسددة كلياً أو جزئياً
        if self.payments.filter(amount__gt=0).exists():
            raise ValidationError("لا يمكن حذف فاتورة مسددة كلياً أو جزئياً. يجب إلغاء سندات القبض المرتبطة بها أولاً.")
        
        # 2. إعادة حالة القراءة إلى Unsynced لتصبح قابلة للفوترة مجدداً
        if self.reading:
            self.reading.status = 'Unsynced'
            self.reading.save(update_fields=['status'])
            
        super().delete(*args, **kwargs)

    @property
    def remaining_amount(self):
        if hasattr(self, 'annotated_paid'):
            paid_dec = Decimal(str(self.annotated_paid))
            return max(self.total_amount - paid_dec, Decimal('0'))
        paid = self.payments.aggregate(total=models.Sum('amount'))['total'] or Decimal('0')
        paid_dec = Decimal(str(paid))
        return max(self.total_amount - paid_dec, Decimal('0'))

    @property
    def subscription_fee(self):
        return self.tax_amount

    class Meta:
        verbose_name = "الفاتورة"
        verbose_name_plural = "الفواتير"
        ordering = ['-id']
        indexes = [
            models.Index(fields=['customer', 'status']),
            models.Index(fields=['issue_date', 'id']),
        ]
