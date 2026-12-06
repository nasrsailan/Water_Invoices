from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from .models import Region, District, Customer, CustomerAccount, UserProfile

class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ['en_name', 'civil_id', 'phone', 'address', 'role']

class UserSerializer(serializers.ModelSerializer):
    en_name = serializers.CharField(required=False, allow_blank=True, default='')
    civil_id = serializers.CharField(required=False, allow_blank=True, default='')
    phone = serializers.CharField(required=False, allow_blank=True, default='')
    address = serializers.CharField(required=False, allow_blank=True, default='')
    role = serializers.CharField(required=False, default='Collector')
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    profile = UserProfileSerializer(read_only=True)
    full_name = serializers.SerializerMethodField()

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        profile = getattr(instance, 'profile', None)
        if profile:
            ret['role'] = profile.role
            ret['en_name'] = profile.en_name or ''
            ret['civil_id'] = profile.civil_id or ''
            ret['phone'] = profile.phone or ''
            ret['address'] = profile.address or ''
        else:
            ret['role'] = 'Collector'
            ret['en_name'] = ''
            ret['civil_id'] = ''
            ret['phone'] = ''
            ret['address'] = ''
        return ret

    def _get_requesting_user_role(self):
        """Get the role of the user making the request."""
        request = self.context.get('request')
        if not request or not request.user or not request.user.is_authenticated:
            return None
        if request.user.is_superuser:
            return 'Admin'
        profile = getattr(request.user, 'profile', None)
        return profile.role if profile else None

    def _validate_role_assignment(self, role):
        """Prevent non-admin users from assigning Admin role."""
        requesting_role = self._get_requesting_user_role()
        if role == 'Admin' and requesting_role != 'Admin':
            raise serializers.ValidationError({
                'role': 'ليس لديك صلاحية لتعيين دور مدير النظام.'
            })

    def create(self, validated_data):
        en_name = validated_data.pop('en_name', '')
        civil_id = validated_data.pop('civil_id', '')
        phone = validated_data.pop('phone', '')
        address = validated_data.pop('address', '')
        role = validated_data.pop('role', 'Collector')
        password = validated_data.pop('password', None)

        # Prevent non-admin from creating Admin users
        self._validate_role_assignment(role)

        # Password is required for new users
        if not password:
            raise serializers.ValidationError({
                'password': 'كلمة المرور مطلوبة عند إنشاء مستخدم جديد.'
            })

        # Validate password strength
        validate_password(password)

        user = User.objects.create(**validated_data)
        user.set_password(password)
        user.save()

        UserProfile.objects.update_or_create(
            user=user,
            defaults={
                'en_name': en_name,
                'civil_id': civil_id,
                'phone': phone,
                'address': address,
                'role': role,
            }
        )
        return user

    def update(self, instance, validated_data):
        en_name = validated_data.pop('en_name', None)
        civil_id = validated_data.pop('civil_id', None)
        phone = validated_data.pop('phone', None)
        address = validated_data.pop('address', None)
        role = validated_data.pop('role', None)
        password = validated_data.pop('password', None)

        # Prevent non-admin from promoting to Admin
        if role is not None:
            self._validate_role_assignment(role)

        # Prevent self-role-change to Admin
        request = self.context.get('request')
        if request and request.user == instance and role == 'Admin':
            current_profile = getattr(instance, 'profile', None)
            if current_profile and current_profile.role != 'Admin':
                raise serializers.ValidationError({
                    'role': 'لا يمكنك ترقية نفسك إلى مدير النظام.'
                })

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if password:
            validate_password(password, user=instance)
            instance.set_password(password)
        instance.save()

        profile, _ = UserProfile.objects.get_or_create(user=instance)
        if en_name is not None:
            profile.en_name = en_name
        if civil_id is not None:
            profile.civil_id = civil_id
        if phone is not None:
            profile.phone = phone
        if address is not None:
            profile.address = address
        if role is not None:
            profile.role = role
        profile.save()

        return instance

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'full_name', 'role', 'profile', 'en_name', 'civil_id',
            'phone', 'address', 'password'
        ]

class RegionSerializer(serializers.ModelSerializer):
    districts_count = serializers.SerializerMethodField()

    def get_districts_count(self, obj):
        if hasattr(obj, 'annotated_districts_count'):
            return obj.annotated_districts_count
        return obj.districts.count()

    class Meta:
        model = Region
        fields = ['id', 'name', 'note', 'districts_count']

class DistrictSerializer(serializers.ModelSerializer):
    region_name = serializers.CharField(source='region.name', read_only=True)
    collector_name = serializers.SerializerMethodField()
    customers_count = serializers.SerializerMethodField()
    meters_count = serializers.SerializerMethodField()

    def get_collector_name(self, obj):
        if obj.collector:
            return obj.collector.get_full_name() or obj.collector.username
        return None

    def get_customers_count(self, obj):
        if hasattr(obj, 'annotated_customers_count'):
            return obj.annotated_customers_count
        return obj.customers.count()

    def get_meters_count(self, obj):
        if hasattr(obj, 'annotated_meters_count'):
            return obj.annotated_meters_count
        return obj.meters.count()

    class Meta:
        model = District
        fields = ['id', 'name', 'region', 'region_name', 'collector', 'collector_name', 'note', 'customers_count', 'meters_count']

class CustomerAccountSerializer(serializers.ModelSerializer):
    total_invoiced = serializers.ReadOnlyField()
    total_paid = serializers.ReadOnlyField()
    outstanding = serializers.ReadOnlyField()
    
    class Meta:
        model = CustomerAccount
        fields = ['id', 'balance', 'total_invoiced', 'total_paid', 'outstanding', 'updated_at']

class CustomerSerializer(serializers.ModelSerializer):
    district_name = serializers.CharField(source='district.name', read_only=True)
    region = serializers.CharField(source='district.region.name', read_only=True)
    account_balance = serializers.SerializerMethodField()
    total_outstanding = serializers.SerializerMethodField()
    total_paid = serializers.SerializerMethodField()
    total_invoiced = serializers.SerializerMethodField()
    meters_count = serializers.SerializerMethodField()
    
    def get_meters_count(self, obj):
        if hasattr(obj, 'annotated_meters_count'):
            return obj.annotated_meters_count
        return obj.meters.count()

    def get_account_balance(self, obj):
        account = getattr(obj, 'account', None)
        if account:
            return float(account.balance)
        return 0
    
    def get_total_outstanding(self, obj):
        if hasattr(obj, 'annotated_unpaid_invoices_total') and hasattr(obj, 'annotated_unpaid_payments_total'):
            outstanding = max(obj.annotated_unpaid_invoices_total - obj.annotated_unpaid_payments_total, 0)
            return float(outstanding)
        account = getattr(obj, 'account', None)
        if account:
            return float(account.outstanding)
        return 0
    
    def get_total_paid(self, obj):
        if hasattr(obj, 'annotated_total_paid'):
            return float(obj.annotated_total_paid)
        account = getattr(obj, 'account', None)
        if account:
            return float(account.total_paid)
        return 0

    def get_total_invoiced(self, obj):
        if hasattr(obj, 'annotated_total_invoiced'):
            return float(obj.annotated_total_invoiced)
        account = getattr(obj, 'account', None)
        if account:
            return float(account.total_invoiced)
        from billing.models import Invoice
        from django.db.models import Sum
        return float(Invoice.objects.filter(customer=obj).aggregate(total=Sum('total_amount'))['total'] or 0)
    
    class Meta:
        model = Customer
        fields = '__all__'
