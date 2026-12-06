from django.contrib import admin
from .models import Meter, MeterReading

@admin.register(Meter)
class MeterAdmin(admin.ModelAdmin):
    list_display = ('serial_number', 'brand', 'customer', 'district', 'meter_type', 'current_reading', 'status')
    list_filter = ('status', 'meter_type', 'district')
    # search_fields = ('serial_number', 'brand', 'customer__name')

@admin.register(MeterReading)
class MeterReadingAdmin(admin.ModelAdmin):
    list_display = ('id', 'meter', 'reading_date', 'previous_value', 'value', 'consumption', 'reader', 'status')
    list_filter = ('status', 'reading_date')
    # search_fields = ('meter__serial_number', 'meter__customer__name')
