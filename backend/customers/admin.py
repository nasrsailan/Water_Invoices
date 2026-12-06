from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import User
from .models import Region, District, Customer, CustomerAccount, UserProfile

class UserProfileInline(admin.StackedInline):
    model = UserProfile
    can_delete = False
    verbose_name_plural = 'الملف التعريفي والصلاحيات'

class UserAdmin(BaseUserAdmin):
    inlines = (UserProfileInline,)

admin.site.unregister(User)
admin.site.register(User, UserAdmin)

@admin.register(Region)
class RegionAdmin(admin.ModelAdmin):
    list_display = ('name', 'note')
    # search_fields = ('name',)

@admin.register(District)
class DistrictAdmin(admin.ModelAdmin):
    list_display = ('name', 'region', 'collector', 'note')
    list_filter = ('region',)
    # search_fields = ('name', 'region__name')

@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ('name', 'civil_id', 'phone', 'district', 'status', 'installed_date')
    list_filter = ('status', 'district')
    # search_fields = ('name', 'civil_id', 'phone')

@admin.register(CustomerAccount)
class CustomerAccountAdmin(admin.ModelAdmin):
    list_display = ('customer', 'balance', 'total_invoiced', 'total_paid', 'outstanding', 'updated_at')
    # search_fields = ('customer__name', 'customer__civil_id')
