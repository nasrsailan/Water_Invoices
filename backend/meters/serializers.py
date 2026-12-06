from rest_framework import serializers
from .models import Meter, MeterReading

class MeterSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source='customer.name', read_only=True)
    region_name = serializers.CharField(source='district.region.name', read_only=True)
    district_name = serializers.CharField(source='district.name', read_only=True)
    address_name = serializers.CharField(source='address', read_only=True)
    customer_district = serializers.CharField(source='customer.district.name', read_only=True)
    tariff_name = serializers.CharField(source='tariff.name', read_only=True)
    meter_type_display = serializers.CharField(source='get_meter_type_display', read_only=True)
    customer_phone = serializers.CharField(source='customer.phone', read_only=True)
    
    class Meta:
        model = Meter
        fields = '__all__'

class MeterReadingSerializer(serializers.ModelSerializer):
    meter_serial = serializers.CharField(source='meter.serial_number', read_only=True)
    customer_id = serializers.IntegerField(source='meter.customer.id', read_only=True)
    customer_name = serializers.CharField(source='meter.customer.name', read_only=True)
    customer_district = serializers.CharField(source='meter.customer.district', read_only=True)
    meter_current_reading = serializers.CharField(source='meter.current_reading', read_only=True)
    reader_name = serializers.SerializerMethodField()
    tariff_name = serializers.CharField(source='meter.tariff.name', read_only=True)
    tariff_price = serializers.DecimalField(source='meter.tariff.price', max_digits=10, decimal_places=0, read_only=True)
    tariff_fixed_fee = serializers.DecimalField(source='meter.tariff.fixed_fee', max_digits=10, decimal_places=0, read_only=True)
    previous_value = serializers.IntegerField(read_only=True)
    consumption = serializers.IntegerField(read_only=True)
    status = serializers.CharField(read_only=True)
    
    def get_reader_name(self, obj):
        if obj.reader:
            return obj.reader.get_full_name() or obj.reader.username
        return None

    def validate(self, data):
        if self.instance and self.instance.status == 'Billed':
            value = data.get('value')
            meter = data.get('meter')
            if (value is not None and value != self.instance.value) or (meter is not None and meter != self.instance.meter):
                raise serializers.ValidationError('لا يمكن تعديل قيمة أو عداد قراءة تم إصدار فاتورة لها بالفعل. يجب إلغاء الفاتورة أولاً.')

        value = data.get('value')
        if value is not None:
            if self.instance:
                prev_val = self.instance.previous_value
            else:
                meter = data.get('meter')
                prev_val = meter.current_reading if meter else 0
                
            if value < prev_val:
                raise serializers.ValidationError({'value': f'قيمة القراءة لا يمكن أن تكون أصغر من القراءة السابقة ({prev_val}).'})
        return data

    class Meta:
        model = MeterReading
        fields = '__all__'
