from decimal import Decimal
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Sum, Count, Subquery, OuterRef, DecimalField
from django.db.models.functions import Coalesce
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.permissions import IsAdmin, IsAdminOrReadOnly
from payments.services import PaymentService
from .models import Region, District, Customer, CustomerAccount
from .serializers import (
    RegionSerializer,
    DistrictSerializer,
    CustomerSerializer,
    CustomerAccountSerializer,
    UserSerializer,
)


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().select_related('profile')
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]
    search_fields = ['username', 'first_name', 'last_name', 'email']
    ordering_fields = ['id', 'username', 'date_joined']
    ordering = ['-id']

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    @action(detail=False, methods=['get'], url_path='me')
    def me(self, request):
        """Return the currently authenticated user's info."""
        serializer = self.get_serializer(request.user)
        return Response(serializer.data)


class RegionViewSet(viewsets.ModelViewSet):
    queryset = Region.objects.annotate(
        annotated_districts_count=Count('districts', distinct=True)
    ).order_by('-id')
    serializer_class = RegionSerializer
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]


class DistrictViewSet(viewsets.ModelViewSet):
    queryset = District.objects.select_related('region', 'collector').annotate(
        annotated_customers_count=Count('customers', distinct=True),
        annotated_meters_count=Count('meters', distinct=True)
    ).order_by('-id')
    serializer_class = DistrictSerializer
    filterset_fields = ['region']
    search_fields = ['name']
    permission_classes = [IsAuthenticated, IsAdminOrReadOnly]


class CustomerViewSet(viewsets.ModelViewSet):
    queryset = Customer.objects.all()
    serializer_class = CustomerSerializer
    filterset_fields = ['district', 'status']
    search_fields = ['name', 'civil_id', 'phone', 'district__name']
    ordering_fields = ['id', 'name', 'created_at']
    ordering = ['-id']
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        from billing.models import Invoice
        from payments.models import Payment

        invoiced_sq = Invoice.objects.filter(customer=OuterRef('pk')).values('customer').annotate(
            total=Sum('total_amount')
        ).values('total')

        paid_sq = Payment.objects.filter(customer=OuterRef('pk')).exclude(payment_method='Balance').values('customer').annotate(
            total=Sum('amount')
        ).values('total')

        unpaid_inv_sq = Invoice.objects.filter(
            customer=OuterRef('pk'),
            status__in=['Unpaid', 'Partial']
        ).values('customer').annotate(
            s=Sum('total_amount')
        ).values('s')

        unpaid_pmt_sq = Payment.objects.filter(
            customer=OuterRef('pk'),
            invoice__status__in=['Unpaid', 'Partial']
        ).values('customer').annotate(
            s=Sum('amount')
        ).values('s')

        return Customer.objects.select_related(
            'account',
            'district__region'
        ).annotate(
            annotated_meters_count=Count('meters', distinct=True),
            annotated_total_invoiced=Coalesce(Subquery(invoiced_sq, output_field=DecimalField(max_digits=12, decimal_places=0)), Decimal('0')),
            annotated_total_paid=Coalesce(Subquery(paid_sq, output_field=DecimalField(max_digits=12, decimal_places=0)), Decimal('0')),
            annotated_unpaid_invoices_total=Coalesce(Subquery(unpaid_inv_sq, output_field=DecimalField(max_digits=12, decimal_places=0)), Decimal('0')),
            annotated_unpaid_payments_total=Coalesce(Subquery(unpaid_pmt_sq, output_field=DecimalField(max_digits=12, decimal_places=0)), Decimal('0')),
        ).order_by('-id')


class CustomerAccountViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CustomerAccount.objects.select_related('customer').all()
    serializer_class = CustomerAccountSerializer
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=['get'], url_path='by-customer/(?P<customer_id>[^/.]+)')
    def by_customer(self, request, customer_id=None):
        """جلب حساب عميل محدد عبر رقم العميل"""
        try:
            account = CustomerAccount.objects.select_related('customer').get(customer_id=customer_id)
            serializer = self.get_serializer(account)
            return Response(serializer.data)
        except CustomerAccount.DoesNotExist:
            return Response({'detail': 'لا يوجد حساب لهذا العميل'}, status=status.HTTP_404_NOT_FOUND)

    @action(detail=False, methods=['post'], url_path='balance-all')
    def balance_all(self, request):
        """موازنة جميع الحسابات: استخدام الأرصدة الفائضة لسداد الفواتير المستحقة"""
        if not IsAdmin().has_permission(request, self):
            return Response(
                {'detail': 'ليس لديك صلاحية تنفيذ هذا الإجراء.'},
                status=status.HTTP_403_FORBIDDEN
            )

        balanced_count = 0
        with transaction.atomic():
            accounts_with_credit = CustomerAccount.objects.select_for_update().filter(balance__gt=0).select_related('customer')
            for account in list(accounts_with_credit):
                PaymentService.apply_balance_to_invoices(account.customer, account)
                balanced_count += 1

        return Response({
            'message': f'تمت الموازنة بنجاح. تم فحص {balanced_count} حساب لديه فائض.'
        })
