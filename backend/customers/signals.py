from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Customer, CustomerAccount


@receiver(post_save, sender=Customer)
def create_customer_account(sender, instance, created, **kwargs):
    """إنشاء حساب تلقائي عند إنشاء عميل جديد"""
    if created:
        CustomerAccount.objects.get_or_create(customer=instance)
