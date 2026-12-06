from decimal import Decimal
from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Payment

class PaymentSerializer(serializers.ModelSerializer):
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True)
    customer_name = serializers.SerializerMethodField()
    collector_name = serializers.SerializerMethodField()
    collected_by = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        required=False,
        allow_null=True
    )
    
    def get_customer_name(self, obj):
        if obj.customer:
            return obj.customer.name
        if obj.invoice and obj.invoice.customer:
            return obj.invoice.customer.name
        return "غير محدد"

    def get_collector_name(self, obj):
        if obj.collected_by:
            return obj.collected_by.get_full_name() or obj.collected_by.username
        return None

    def to_internal_value(self, data):
        data = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'collected_by' in data:
            val = data.get('collected_by')
            if val is None or val == '' or not str(val).isdigit():
                data['collected_by'] = None
        if 'invoice' in data and data['invoice'] == '':
            data['invoice'] = None
        return super().to_internal_value(data)

    def validate(self, attrs):
        if self.instance:
            # 1. منع تعديل سندات السداد الآلي من الرصيد تماماً
            if self.instance.payment_method == 'Balance':
                raise serializers.ValidationError("لا يمكن تعديل سندات السداد الآلي من الرصيد.")
            
            # 2. منع تعديل الأعمدة المالية الحساسة (المبلغ، العميل، الفاتورة، طريقة السداد) بعد اعتماد السند
            if 'amount' in attrs and Decimal(str(attrs['amount'])) != Decimal(str(self.instance.amount)):
                raise serializers.ValidationError({"amount": "لا يمكن تعديل مبلغ سند القبض بعد إنشائه واعتماده."})
            if 'customer' in attrs and attrs['customer'] != self.instance.customer:
                raise serializers.ValidationError({"customer": "لا يمكن تغيير المشترك المرتبط بالسند بعد اعتماده."})
            if 'invoice' in attrs and attrs['invoice'] != self.instance.invoice:
                raise serializers.ValidationError({"invoice": "لا يمكن تغيير الفاتورة المرتبطة بالسند بعد اعتماده."})
            if 'payment_method' in attrs and attrs['payment_method'] != self.instance.payment_method:
                raise serializers.ValidationError({"payment_method": "لا يمكن تغيير طريقة السداد بعد اعتماد السند."})
        else:
            # التحقق عند إنشاء سند جديد
            amount = attrs.get('amount')
            if amount is not None and Decimal(str(amount)) <= Decimal('0'):
                raise serializers.ValidationError({"amount": "مبلغ السند يجب أن يكون أكبر من الصفر."})

            customer = attrs.get('customer')
            invoice = attrs.get('invoice')

            if not customer and not invoice:
                raise serializers.ValidationError({"customer": "يجب تحديد المشترك أو الفاتورة المراد سدادها."})

            if invoice:
                if invoice.status == 'Cancelled':
                    raise serializers.ValidationError({"invoice": "لا يمكن سداد فاتورة ملغاة."})
                if customer and invoice.customer != customer:
                    raise serializers.ValidationError({"invoice": "الفاتورة المحددة لا تنتمي للمشترك المحدد."})

        return attrs
    
    class Meta:
        model = Payment
        fields = '__all__'
