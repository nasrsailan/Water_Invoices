from datetime import timedelta
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Payment
from .serializers import PaymentSerializer


class PaymentViewSet(viewsets.ModelViewSet):
    queryset = Payment.objects.select_related(
        'customer',
        'invoice__customer',
        'collected_by'
    ).order_by('-payment_date', '-id')
    serializer_class = PaymentSerializer
    filterset_fields = ['payment_method', 'invoice', 'customer']
    search_fields = ['reference_number', 'customer__name', 'invoice__invoice_number', 'note']
    ordering_fields = ['id', 'payment_date', 'amount', 'created_at']
    ordering = ['-payment_date', '-id']
    permission_classes = [IsAuthenticated]

    def create(self, request, *args, **kwargs):
        # 1. فحص مفتاح منع التكرار (Idempotency Key)
        idempotency_key = (
            request.headers.get('X-Idempotency-Key') or 
            request.data.get('idempotency_key')
        )
        if idempotency_key:
            existing_payment = Payment.objects.filter(idempotency_key=idempotency_key).first()
            if existing_payment:
                serializer = self.get_serializer(existing_payment)
                return Response(serializer.data, status=status.HTTP_200_OK)

        # 2. فحص محاولات الإرسال المزدوج السريعة (خلال 5 ثوانٍ) لمنع السداد المتكرر عند النقر المزدوج
        customer_id = request.data.get('customer')
        invoice_id = request.data.get('invoice') or None
        amount = request.data.get('amount')
        payment_method = request.data.get('payment_method', 'Cash')

        if customer_id and amount is not None:
            cutoff_time = timezone.now() - timedelta(seconds=5)
            duplicate_candidate = Payment.objects.filter(
                customer_id=customer_id,
                invoice_id=invoice_id,
                amount=amount,
                payment_method=payment_method,
                created_at__gte=cutoff_time
            ).first()

            if duplicate_candidate:
                serializer = self.get_serializer(duplicate_candidate)
                return Response(serializer.data, status=status.HTTP_200_OK)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        # حفظ السند مع مفتاح idempotency_key إن وجد
        if idempotency_key:
            payment = serializer.save(idempotency_key=idempotency_key)
        else:
            payment = serializer.save()

        headers = self.get_success_headers(serializer.data)
        return Response(self.get_serializer(payment).data, status=status.HTTP_201_CREATED, headers=headers)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.payment_method == 'Balance':
            return Response(
                {"detail": "لا يمكن حذف سندات السداد الآلي من الرصيد مباشرة؛ يتم إلغاؤها آلياً عند حذف السند المصدري الأصلي."},
                status=status.HTTP_400_BAD_REQUEST
            )
        from django.core.exceptions import ValidationError
        try:
            return super().destroy(request, *args, **kwargs)
        except ValidationError as e:
            msg = e.message if hasattr(e, 'message') else str(e)
            return Response({"detail": msg}, status=status.HTTP_400_BAD_REQUEST)
