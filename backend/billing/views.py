from decimal import Decimal
from io import BytesIO
from django.http import HttpResponse
from django.db.models import Sum, Count, Subquery, OuterRef, DecimalField
from django.db.models.functions import Coalesce
from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from xhtml2pdf import pisa

from core.permissions import IsAdmin, IsAdminOrReadOnly
from .models import Invoice, SystemSetting, Tariff, Discount, ServiceModel, Service
from .serializers import (
    InvoiceSerializer, SystemSettingSerializer,
    TariffSerializer, DiscountSerializer, ServiceModelSerializer, ServiceSerializer
)


class TariffViewSet(viewsets.ModelViewSet):
    queryset = Tariff.objects.annotate(annotated_meters_count=Count('meters', distinct=True)).order_by('-id')
    serializer_class = TariffSerializer
    search_fields = ['name']
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]

class DiscountViewSet(viewsets.ModelViewSet):
    queryset = Discount.objects.all().order_by('-id')
    serializer_class = DiscountSerializer
    search_fields = ['name']
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]

class ServiceModelViewSet(viewsets.ModelViewSet):
    queryset = ServiceModel.objects.all().order_by('-id')
    serializer_class = ServiceModelSerializer
    search_fields = ['name']
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]

class ServiceViewSet(viewsets.ModelViewSet):
    queryset = Service.objects.select_related('customer', 'service_model').order_by('-id')
    serializer_class = ServiceSerializer
    filterset_fields = ['customer', 'status', 'service_model']
    search_fields = ['customer__name', 'service_model__name']
    permission_classes = [IsAuthenticated]

class SystemSettingView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        setting = SystemSetting.get_settings()
        serializer = SystemSettingSerializer(setting)
        return Response(serializer.data)

    def post(self, request):
        # Only admins can modify system settings
        if not IsAdmin().has_permission(request, self):
            return Response(
                {'detail': 'ليس لديك صلاحية لتعديل إعدادات النظام.'},
                status=403
            )
        setting = SystemSetting.get_settings()
        serializer = SystemSettingSerializer(setting, data=request.data, partial=True)
        if serializer.is_valid():
            saved_setting = serializer.save()
            return Response(SystemSettingSerializer(saved_setting).data)
        return Response(serializer.errors, status=400)

    def put(self, request):
        return self.post(request)

class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from customers.models import Customer
        from meters.models import Meter
        from payments.models import Payment
        
        total_customers = Customer.objects.count()
        active_meters = Meter.objects.filter(status='Active').count()
        total_meters = Meter.objects.count()
        unpaid_invoices = Invoice.objects.filter(status='Unpaid').count()
        total_invoices = Invoice.objects.count()
        
        total_collected = Payment.objects.exclude(payment_method='Balance').aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0')
        
        total_invoiced = Invoice.objects.exclude(status='Cancelled').aggregate(
            total=Sum('total_amount')
        )['total'] or Decimal('0')
        
        return Response({
            'total_customers': total_customers,
            'active_meters': active_meters,
            'total_meters': total_meters,
            'unpaid_invoices': unpaid_invoices,
            'total_invoices': total_invoices,
            'total_collected': float(total_collected),
            'total_invoiced': float(total_invoiced),
        })

class InvoiceViewSet(viewsets.ModelViewSet):
    queryset = Invoice.objects.all()
    serializer_class = InvoiceSerializer
    filterset_fields = ['status', 'customer']
    search_fields = ['invoice_number', 'customer__name', 'reading__meter__serial_number']
    ordering_fields = ['id', 'invoice_number', 'issue_date', 'due_date', 'total_amount']
    ordering = ['-id']
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        from payments.models import Payment
        paid_sq = Payment.objects.filter(invoice=OuterRef('pk')).values('invoice').annotate(
            total=Sum('amount')
        ).values('total')

        return Invoice.objects.select_related(
            'customer__district__region',
            'reading__meter__tariff',
            'reading__meter__customer',
            'discount'
        ).annotate(
            annotated_paid=Coalesce(Subquery(paid_sq, output_field=DecimalField(max_digits=12, decimal_places=0)), Decimal('0'))
        ).order_by('-id')

    @action(detail=False, methods=['get'])
    def all_invoices(self, request):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def perform_create(self, serializer):
        invoice = serializer.save()
        if invoice.reading:
            invoice.reading.status = 'Billed'
            invoice.reading.save()

    def perform_update(self, serializer):
        old_instance = self.get_object()
        old_reading = old_instance.reading
        invoice = serializer.save()
        if old_reading and old_reading != invoice.reading:
            old_reading.status = 'Unsynced'
            old_reading.save()
        if invoice.reading:
            invoice.reading.status = 'Billed'
            invoice.reading.save()

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        from django.core.exceptions import ValidationError
        try:
            instance.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except ValidationError as e:
            msg = e.message if hasattr(e, 'message') else str(e)
            return Response({'detail': msg}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'])
    def generate_pdf(self, request, pk=None):
        invoice = self.get_object()
        setting = SystemSetting.get_settings()
        
        reading_info = f"قراءة العداد ({invoice.reading.meter.serial_number})" if invoice.reading and getattr(invoice.reading, 'meter', None) else "استهلاك مياه"
        
        tax_row = f'<tr><td>ضريبة القيمة المضافة</td><td>{invoice.tax_amount} ريال</td></tr>' if invoice.tax_amount and invoice.tax_amount > 0 else ''
        subtotal_val = invoice.subtotal if (invoice.subtotal and invoice.subtotal > 0) else (invoice.total_amount - (invoice.tax_amount or 0))

        html_string = f"""
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <style>
                body {{ font-family: sans-serif; padding: 40px; }}
                .header {{ text-align: center; margin-bottom: 25px; border-bottom: 2px solid #0284c7; padding-bottom: 15px; }}
                .company-name {{ font-size: 1.5em; font-weight: bold; color: #0369a1; }}
                table {{ width: 100%; border-collapse: collapse; margin-top: 20px; }}
                th, td {{ border: 1px solid #ddd; padding: 8px; text-align: right; }}
                th {{ background-color: #f8fafc; color: #334155; }}
                .total {{ font-weight: bold; font-size: 1.2em; margin-top: 20px; color: #0369a1; }}
                .footer {{ margin-top: 40px; font-size: 0.85em; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 10px; }}
            </style>
        </head>
        <body>
            <div class="header">
                <div class="company-name">{setting.company_name}</div>
                {f'<p style="font-size: 0.85em; color: #64748b; margin: 4px 0;">الرقم الضريبي: {setting.tax_number}</p>' if setting.tax_number else ''}
            </div>

            <h1>فاتورة استهلاك مياه رقم: {invoice.invoice_number}</h1>
            <p><strong>المشترك:</strong> {invoice.customer.name}</p>
            <p><strong>تاريخ الإصدار:</strong> {invoice.issue_date}</p>
            <p><strong>تاريخ الاستحقاق:</strong> {invoice.due_date}</p>
            
            <table>
                <tr><th>الوصف والبيان</th><th>المبلغ المستحق</th></tr>
                <tr><td>{reading_info}</td><td>{subtotal_val} ريال</td></tr>
                {tax_row}
            </table>
            
            <p class="total">الإجمالي المستحق: {invoice.total_amount} ريال</p>
            
            {f'<div class="footer">{setting.invoice_footer}</div>' if setting.invoice_footer else ''}
        </body>
        </html>
        """
        
        pdf_file = BytesIO()
        pisa_status = pisa.CreatePDF(html_string, dest=pdf_file)
        
        if pisa_status.err:
            return HttpResponse('حدث خطأ أثناء إنشاء ملف PDF', status=500)
            
        response = HttpResponse(pdf_file.getvalue(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="invoice_{invoice.invoice_number}.pdf"'
        return response
