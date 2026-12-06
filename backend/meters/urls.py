from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import MeterViewSet, MeterReadingViewSet

router = DefaultRouter()
router.register(r'readings', MeterReadingViewSet)
router.register(r'', MeterViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
