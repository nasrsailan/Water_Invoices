import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from customers.models import Region, District, Customer

def seed():
    # 1. Create Regions
    regions_data = ['Al-Madinah', 'Riyadh', 'Jeddah']
    regions = {}
    for name in regions_data:
        region, _ = Region.objects.get_or_create(name=name)
        regions[name] = region
        print(f"Region: {name}")

    # 2. Create Districts
    districts_data = [
        ('Al-Azhari', 'Al-Madinah'),
        ('Al-Baqi', 'Al-Madinah'),
        ('Olaya', 'Riyadh'),
        ('Al-Hamra', 'Jeddah'),
    ]
    districts = {}
    for dist_name, reg_name in districts_data:
        district, _ = District.objects.get_or_create(name=dist_name, region=regions[reg_name])
        districts[dist_name] = district
        print(f"District: {dist_name} in {reg_name}")

    # 3. Create Customers
    customers_data = [
        {
            'name': 'Ahmed Mohammed',
            'civil_id': '1000000001',
            'phone': '0500000001',
            'district': districts['Al-Azhari'],
            'status': 'Active'
        },
        {
            'name': 'Sarah Ali',
            'civil_id': '1000000002',
            'phone': '0500000002',
            'district': districts['Al-Baqi'],
            'status': 'Active'
        },
        {
            'name': 'Al-Bayan Company',
            'civil_id': '2000000001',
            'phone': '0110000001',
            'district': districts['Olaya'],
            'status': 'Active'
        }
    ]

    for cdata in customers_data:
        customer, created = Customer.objects.get_or_create(
            civil_id=cdata['civil_id'],
            defaults=cdata
        )
        if created:
            print(f"Created customer: {customer.name}")
        else:
            print(f"Customer already exists: {customer.name}")

if __name__ == '__main__':
    seed()
