from rest_framework import serializers
from django.db import models
from .models import Invoice, SystemSetting, Tariff, Discount, ServiceModel, Service

class TariffSerializer(serializers.ModelSerializer):
    meters_count = serializers.SerializerMethodField()

    def get_meters_count(self, obj):
        if hasattr(obj, 'annotated_meters_count'):
            return obj.annotated_meters_count
        return obj.meters.count()

    class Meta:
        model = Tariff
        fields = '__all__'

class DiscountSerializer(serializers.ModelSerializer):
    class Meta:
        model = Discount
        fields = '__all__'

class ServiceModelSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceModel
        fields = '__all__'

class ServiceSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    service_name = serializers.CharField(source='service_model.name', read_only=True)
    service_price = serializers.DecimalField(source='service_model.service_price', max_digits=10, decimal_places=0, read_only=True)
    class Meta:
        model = Service
        fields = '__all__'

class SystemSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSetting
        fields = '__all__'

class InvoiceSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    discount_name = serializers.CharField(source='discount.name', read_only=True)
    invoice_number = serializers.CharField(read_only=True)
    remaining_amount = serializers.ReadOnlyField()
    meter_serial = serializers.SerializerMethodField()
    reading_meter = serializers.SerializerMethodField()
    consumption = serializers.SerializerMethodField()
    reading_date = serializers.SerializerMethodField()
    current_reading = serializers.SerializerMethodField()
    previous_reading = serializers.SerializerMethodField()
    customer_address = serializers.SerializerMethodField()
    customer_phone = serializers.SerializerMethodField()
    customer_civil_id = serializers.SerializerMethodField()
    customer_district = serializers.SerializerMethodField()
    previous_arrears = serializers.SerializerMethodField()
    subscription_fee = serializers.ReadOnlyField()
    
    class Meta:
        model = Invoice
        fields = '__all__'

    def get_meter_serial(self, obj):
        if obj.reading_id and getattr(obj, 'reading', None) and getattr(obj.reading, 'meter', None):
            return obj.reading.meter.serial_number
        return None

    def get_reading_meter(self, obj):
        return self.get_meter_serial(obj)

    def get_consumption(self, obj):
        if obj.reading_id and getattr(obj, 'reading', None):
            return obj.reading.consumption
        return None

    def get_reading_date(self, obj):
        if obj.reading_id and getattr(obj, 'reading', None):
            return obj.reading.reading_date
        return None

    def get_current_reading(self, obj):
        if obj.reading_id and getattr(obj, 'reading', None):
            return obj.reading.value
        return None

    def get_previous_reading(self, obj):
        if obj.reading_id and getattr(obj, 'reading', None):
            return obj.reading.previous_value
        return None

    def get_customer_address(self, obj):
        return obj.customer.address if getattr(obj, 'customer', None) else None

    def get_customer_phone(self, obj):
        return obj.customer.phone if getattr(obj, 'customer', None) else None

    def get_customer_civil_id(self, obj):
        return obj.customer.civil_id if getattr(obj, 'customer', None) else None

    def get_customer_district(self, obj):
        cust = getattr(obj, 'customer', None)
        if cust and getattr(cust, 'district', None):
            district = cust.district
            reg = f" - {district.region.name}" if getattr(district, 'region', None) else ""
            return f"{district.name}{reg}"
        return None

    def get_previous_arrears(self, obj):
        if not obj.customer_id or not obj.id:
            return 0.0
        from .services import BillingService
        return BillingService.calculate_previous_arrears(
            customer_id=obj.customer_id,
            invoice_id=obj.id,
            issue_date=obj.issue_date
        )

