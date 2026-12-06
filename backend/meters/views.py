from rest_framework import status
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Meter, MeterReading
from .serializers import MeterSerializer, MeterReadingSerializer


class MeterViewSet(viewsets.ModelViewSet):
    queryset = Meter.objects.select_related(
        'customer__district__region',
        'district__region',
        'tariff'
    ).order_by('-id')
    serializer_class = MeterSerializer
    filterset_fields = ['status', 'customer', 'district', 'tariff','meter_type']
    search_fields = ['serial_number', 'brand', 'customer__name', 'district__name']
    ordering_fields = ['id', 'serial_number', 'installation_date', 'created_at']
    ordering = ['-id']
    permission_classes = [IsAuthenticated]


class MeterReadingViewSet(viewsets.ModelViewSet):
    queryset = MeterReading.objects.select_related(
        'meter__customer__district__region',
        'meter__district__region',
        'meter__tariff',
        'reader'
    ).order_by('-reading_date', '-id')
    serializer_class = MeterReadingSerializer
    filterset_fields = ['meter', 'status', 'meter__customer']
    search_fields = ['meter__serial_number', 'meter__customer__name', 'reader__username']
    ordering_fields = ['id', 'reading_date', 'value', 'consumption']
    ordering = ['-reading_date', '-id']
    permission_classes = [IsAuthenticated]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        from django.core.exceptions import ValidationError
        try:
            instance.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except ValidationError as e:
            msg = e.message if hasattr(e, 'message') else str(e)
            return Response({'detail': msg}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def create_invoice(self, request, pk=None):
        reading = self.get_object()
        from billing.services import BillingService
        from django.core.exceptions import ValidationError

        unit_price = request.data.get('unit_price')
        sub_fee = request.data.get('subscription_fee') or request.data.get('fixed_fee') or request.data.get('tax_amount')
        discount_id = request.data.get('discount') or request.data.get('discount_id')
        discount_amount = request.data.get('discount_amount')

        try:
            invoice = BillingService.create_invoice_for_reading(
                reading=reading,
                override_unit_price=unit_price,
                override_sub_fee=sub_fee,
                discount_id=discount_id,
                custom_discount_amount=discount_amount
            )
            return Response({
                'message': 'تم إنشاء الفاتورة بنجاح',
                'invoice_id': invoice.id,
                'invoice_number': invoice.invoice_number
            })
        except ValidationError as e:
            msg = e.message if hasattr(e, 'message') else str(e)
            return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'])
    def bulk_create_invoices(self, request):
        from billing.services import BillingService
        from django.core.exceptions import ValidationError

        override_unit_price = request.data.get('unit_price')
        override_sub_fee = request.data.get('subscription_fee') or request.data.get('fixed_fee') or request.data.get('tax_amount')
        discount_id = request.data.get('discount') or request.data.get('discount_id')
        discount_amount = request.data.get('discount_amount')

        try:
            invoices, count = BillingService.bulk_create_invoices(
                override_unit_price=override_unit_price,
                override_sub_fee=override_sub_fee,
                discount_id=discount_id,
                custom_discount_amount=discount_amount
            )
            if count == 0:
                return Response({'message': 'لا توجد قراءات صالحة غير مزامنة حالياً'})
            return Response({'message': f'تم إصدار {count} فاتورة بنجاح بناءً على تعريفات العدادات والخصومات المعتمدة'})
        except ValidationError as e:
            msg = e.message if hasattr(e, 'message') else str(e)
            return Response({'error': msg}, status=status.HTTP_400_BAD_REQUEST)

