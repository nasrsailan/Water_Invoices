from django.db import models
from django.db.models import Sum
from django.contrib.auth.models import User


class UserProfile(models.Model):
    """الملف التعريفي والصلاحيات للمستخدم (جامع، قارئ، مدير)"""
    ROLE_CHOICES = [
        ('Admin', 'مدير النظام'),
        ('Collector', 'محصل مالي'),
        ('Reader', 'قارئ عدادات'),
        ('Accountant', 'محاسب'),
    ]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    en_name = models.CharField(max_length=100, blank=True, null=True, verbose_name="الاسم بالإنجليزي")
    civil_id = models.CharField(max_length=50, blank=True, null=True, verbose_name="رقم الهوية")
    phone = models.CharField(max_length=20, blank=True, null=True, verbose_name="رقم الهاتف")
    address = models.TextField(blank=True, null=True, verbose_name="العنوان")
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='Collector', verbose_name="الدور الوظيفي")

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} ({self.get_role_display()})"

    class Meta:
        verbose_name = "ملف المستخدم"
        verbose_name_plural = "ملفات المستخدمين"


class Region(models.Model):
    name = models.CharField(max_length=100, verbose_name="اسم المنطقة")
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")
    
    def __str__(self):
        return self.name

    class Meta:
        verbose_name = "المنطقة"
        verbose_name_plural = "المناطق"


class District(models.Model):
    name = models.CharField(max_length=100, verbose_name="اسم الحي")
    region = models.ForeignKey(Region, on_delete=models.CASCADE, related_name='districts', verbose_name="المنطقة")
    collector = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='collected_districts', verbose_name="المحصل المسؤول")
    note = models.TextField(blank=True, null=True, verbose_name="ملاحظات")
    
    def __str__(self):
        return f"{self.name} - {self.region.name}"

    class Meta:
        verbose_name = "الحي"
        verbose_name_plural = "الأحياء"


class Customer(models.Model):
    STATUS_CHOICES = [
        ('Active', 'Active'),
        ('Inactive', 'Inactive'),
    ]
    name = models.CharField(max_length=255, verbose_name="اسم المشترك")
    en_name = models.CharField(max_length=255, blank=True, null=True, verbose_name="الاسم بالإنجليزية")
    civil_id = models.CharField(max_length=50, unique=True, verbose_name="رقم الهوية")
    phone = models.CharField(max_length=20, verbose_name="رقم الهاتف")
    email = models.EmailField(blank=True, null=True, verbose_name="البريد الإلكتروني")
    district = models.ForeignKey(District, on_delete=models.SET_NULL, null=True, blank=True, related_name='customers', verbose_name="الحي")
    address = models.TextField(blank=True, null=True, verbose_name="العنوان التفصيلي")
    installed_date = models.DateField(blank=True, null=True, verbose_name="تاريخ الاشتراك")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Active', db_index=True, verbose_name="حالة الحساب")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return self.name

    class Meta:
        verbose_name = "المشترك"
        verbose_name_plural = "المشتركون"
        ordering = ['-id']


class CustomerAccount(models.Model):
    """دفتر حساب المشترك - يتتبع الرصيد المالي (فائض / مديونية)"""
    customer = models.OneToOneField(Customer, on_delete=models.CASCADE, related_name='account', verbose_name="المشترك")
    balance = models.DecimalField(max_digits=12, decimal_places=0, default=0, db_index=True, verbose_name="الرصيد الفائض")
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def total_invoiced(self):
        """إجمالي مبالغ الفواتير"""
        from billing.models import Invoice
        return Invoice.objects.filter(customer=self.customer).aggregate(total=Sum('total_amount'))['total'] or 0

    @property
    def total_paid(self):
        """إجمالي المدفوعات المسددة من خارج الرصيد الدائن"""
        from payments.models import Payment
        return Payment.objects.filter(customer=self.customer).exclude(payment_method='Balance').aggregate(total=Sum('amount'))['total'] or 0

    @property
    def outstanding(self):
        """المبلغ المتبقي المطلوب سداده (الفواتير غير المسددة)"""
        from billing.models import Invoice
        unpaid = Invoice.objects.filter(customer=self.customer, status__in=['Unpaid', 'Partial'])
        total_remaining = sum(inv.remaining_amount for inv in unpaid)
        return total_remaining

    def __str__(self):
        return f"حساب {self.customer.name} - الرصيد: {self.balance}"

    class Meta:
        verbose_name = "حساب المشترك"
        verbose_name_plural = "حسابات المشتركين"
