from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    InvoiceViewSet, SystemSettingView, DashboardStatsView,
    TariffViewSet, DiscountViewSet, ServiceModelViewSet, ServiceViewSet
)

router = DefaultRouter()
router.register(r'tariffs', TariffViewSet)
router.register(r'discounts', DiscountViewSet)
router.register(r'service-models', ServiceModelViewSet)
router.register(r'services', ServiceViewSet)
router.register(r'', InvoiceViewSet)

urlpatterns = [
    path('dashboard-stats/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path('settings/', SystemSettingView.as_view(), name='system-settings'),
    path('', include(router.urls)),
]
