from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import RegionViewSet, DistrictViewSet, CustomerViewSet, CustomerAccountViewSet, UserViewSet

router = DefaultRouter()
router.register(r'users', UserViewSet)
router.register(r'regions', RegionViewSet)
router.register(r'districts', DistrictViewSet)
router.register(r'accounts', CustomerAccountViewSet)
router.register(r'', CustomerViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
