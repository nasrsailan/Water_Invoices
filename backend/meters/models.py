import re
from django.db import models
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from customers.models import Customer, District


def generate_meter_serial():
    """
    توليد رقم تسلسلي للعداد بصيغة MTR-NNNNNN
    يعتمد على أعلى رقم تسلسلي مسجل فعلياً بدلاً من الاعتماد على المعرف الأولي id.
    """
    prefix = 'MTR-'
    existing_serials = Meter.objects.filter(
        serial_number__startswith=prefix
    ).values_list('serial_number', flat=True)

    max_seq = 0
    pattern = re.compile(r'^MTR-(\d+)$')
    for serial in existing_serials:
        match = pattern.match(serial)
        if match:
            try:
                seq = int(match.group(1))
                if seq > max_seq:
                    max_seq = seq
            except ValueError:
                pass

    next_seq = max_seq + 1
    return f'{prefix}{next_seq:06d}'


class Meter(models.Model):
    STATUS_CHOICES = [
        ('Active', 'Active'),
        ('Inactive', 'Inactive'),
        ('Maintenance', 'Maintenance'),
    ]
    METER_TYPE_CHOICES = [
        ('normal', 'عداد مشترك '),
        ('central', 'عداد مركزي'),
    ]
    serial_number = models.CharField(max_length=100, unique=True, blank=True, verbose_name="الرقم التسلسلي")
    brand = models.CharField(max_length=100, blank=True, null=True, verbose_name="الماركة / الموديل")
    installation_date = models.DateField(blank=True, null=True, verbose_name="تاريخ التركيب")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Active', db_index=True, verbose_name="حالة العداد")
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True, blank=True, related_name='meters', verbose_name="المشترك")
    district = models.ForeignKey(District, on_delete=models.SET_NULL, null=True, blank=True, related_name='meters', verbose_name="الحي السكني")
    address = models.TextField(blank=True, null=True, verbose_name="العنوان التفصيلي")
    meter_type = models.CharField(max_length=20, choices=METER_TYPE_CHOICES, default='normal', verbose_name="نوع العداد")
    current_reading = models.IntegerField(default=0, verbose_name="القراءة الحالية")
    tariff = models.ForeignKey('billing.Tariff', on_delete=models.SET_NULL, null=True, blank=True, related_name='meters', verbose_name="تعريفة العداد")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.serial_number:
            self.serial_number = generate_meter_serial()
        super().save(*args, **kwargs)

    def __str__(self):
        type_lbl = "مركزي" if self.meter_type == 'central' else "عادي"
        return f"عداد {self.serial_number} ({type_lbl})"

    class Meta:
        verbose_name = "العداد"
        verbose_name_plural = "العدادات"
        ordering = ['-id']


class MeterReading(models.Model):
    STATUS_CHOICES = [
        ('Unsynced', 'Unsynced'),
        ('Billed', 'Billed'),
    ]
    meter = models.ForeignKey(Meter, on_delete=models.CASCADE, related_name='readings', verbose_name="العداد")
    reader = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='readings', verbose_name="القارئ")
    reading_date = models.DateField(db_index=True, verbose_name="تاريخ القراءة")
    value = models.IntegerField(default=0, verbose_name="القراءة الحالية")
    previous_value = models.IntegerField(default=0, verbose_name="القراءة السابقة")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Unsynced', db_index=True, verbose_name="حالة الفوترة")
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def consumption(self):
        """حجم الاستهلاك بالمتر المكعب"""
        return max(self.value - self.previous_value, 0)
    
    def clean(self):
        super().clean()
        
        # 1. منع تعديل قيمة أو عداد قراءة تم إصدار فاتورة لها بالفعل
        if self.pk:
            old = MeterReading.objects.filter(pk=self.pk).first()
            if old and old.status == 'Billed':
                if old.value != self.value or old.meter_id != self.meter_id:
                    raise ValidationError({
                        'value': 'لا يمكن تعديل قيمة أو عداد قراءة تم إصدار فاتورة لها بالفعل. يجب إلغاء الفاتورة أولاً.'
                    })

        # 2. التحقق من أن القراءة الجديدة ليست أقل من السابقة
        prev_val = self.previous_value
        if not self.pk and getattr(self, 'meter_id', None):
            prev_val = self.meter.current_reading
            
        if self.value is not None and prev_val is not None:
            if self.value < prev_val:
                raise ValidationError({
                    'value': f'القراءة الجديدة ({self.value}) لا يمكن أن تكون أقل من القراءة السابقة ({prev_val}).'
                })

    def save(self, *args, **kwargs):
        self.clean()
        is_new = not self.pk
        if is_new and getattr(self, 'meter_id', None):
            if self.previous_value == 0:
                self.previous_value = self.meter.current_reading
        
        super().save(*args, **kwargs)
        
        # تحديث قراءة العداد الحالية فقط إذا كانت هذه أحدث قراءة زمنياً للعداد
        if self.meter:
            latest = self.meter.readings.order_by('-reading_date', '-id').first()
            if latest and latest.pk == self.pk:
                self.meter.current_reading = self.value
                self.meter.save(update_fields=['current_reading'])

    def delete(self, *args, **kwargs):
        current = MeterReading.objects.filter(pk=self.pk).first()
        status_to_check = current.status if current else self.status
        if status_to_check == 'Billed':
            raise ValidationError('لا يمكن حذف قراءة تم إصدار فاتورة لها بالفعل. يجب إلغاء الفاتورة أولاً.')
        meter = self.meter
        super().delete(*args, **kwargs)
        # إعادة حساب قراءة العداد الحالية من أحدث قراءة متبقية بعد الحذف
        if meter:
            latest = meter.readings.order_by('-reading_date', '-id').first()
            meter.current_reading = latest.value if latest else 0
            meter.save(update_fields=['current_reading'])

    def __str__(self):
        return f"قراءة {self.meter.serial_number} بتاريخ {self.reading_date} - {self.value}"

    class Meta:
        verbose_name = "سجل القراءة"
        verbose_name_plural = "سجلات القراءات"
        ordering = ['-reading_date', '-id']
        indexes = [
            models.Index(fields=['meter', '-reading_date', '-id']),
        ]
