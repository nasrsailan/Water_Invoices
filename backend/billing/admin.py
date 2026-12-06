from django.contrib import admin
from .models import Invoice, SystemSetting, Tariff, Discount, ServiceModel, Service

@admin.register(Tariff)
class TariffAdmin(admin.ModelAdmin):
    list_display = ('name', 'price', 'fixed_fee', 'is_active', 'created_at')
    # search_fields = ('name',)

@admin.register(Discount)
class DiscountAdmin(admin.ModelAdmin):
    list_display = ('name', 'discount_type', 'price', 'is_active', 'created_at')
    # search_fields = ('name',)

@admin.register(ServiceModel)
class ServiceModelAdmin(admin.ModelAdmin):
    list_display = ('name', 'service_price', 'status')
    # search_fields = ('name',)

@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ('id', 'customer', 'service_model', 'date_requested', 'status')
    list_filter = ('status', 'service_model')
    # search_fields = ('customer__name', 'service_model__name')

@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ('invoice_number', 'customer', 'total_amount', 'status', 'issue_date', 'due_date')
    list_filter = ('status',)
    # search_fields = ('invoice_number', 'customer__name')

@admin.register(SystemSetting)
class SystemSettingAdmin(admin.ModelAdmin):
    list_display = ('company_name', 'owner_name', 'phone', 'tax_number', 'due_days')
