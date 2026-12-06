/**
 * تعريفات الأنواع المشتركة لمنظومة فواتير المياه (Water Invoices Project)
 * تطابق بدقة الـ Models والـ Serializers الخاصة بـ Django REST Framework
 */

// 1. استجابة الترقيم العامة (Paginated Response)
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// 2. أدوار وبيانات المستخدمين (User & Profile)
export type UserRole = 'Admin' | 'Collector' | 'Reader' | 'Accountant';

export interface UserProfile {
  en_name?: string;
  civil_id?: string;
  phone?: string;
  address?: string;
  role: UserRole;
}

export interface User {
  id: number;
  username: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  role?: UserRole;
  profile?: UserProfile;
  en_name?: string;
  civil_id?: string;
  phone?: string;
  address?: string;
  password?: string;
}

// 3. المناطق والأحياء (Geographical Entities)
export interface Region {
  id: number;
  name: string;
  note?: string;
  districts_count?: number;
}

export interface District {
  id: number;
  name: string;
  region: number;
  region_name?: string;
  collector?: number | null;
  collector_name?: string | null;
  note?: string;
  customers_count?: number;
  meters_count?: number;
}

// 4. المشتركون والحسابات المالية (Customer & Account)
export interface CustomerAccount {
  id: number;
  balance: number | string;
  total_invoiced: number | string;
  total_paid: number | string;
  outstanding: number | string;
  updated_at?: string;
}

export interface Customer {
  id: number;
  name: string;
  en_name?: string;
  civil_id: string;
  phone: string;
  email?: string;
  district?: number | null;
  district_name?: string;
  region?: string;
  address?: string;
  installed_date?: string;
  status: 'Active' | 'Inactive';
  created_at?: string;
  updated_at?: string;
  account_balance?: number;
  total_outstanding?: number;
  total_paid?: number;
  total_invoiced?: number;
  meters_count?: number;
}

// 5. التعريفات والخصومات وإعدادات النظام (Tariff, Discount, Settings)
export interface Tariff {
  id: number;
  name: string;
  price: string | number;
  fixed_fee: string | number;
  note?: string;
  is_active: boolean;
  meters_count?: number;
  created_at?: string;
}

export interface Discount {
  id: number;
  name: string;
  discount_type: 'Fixed' | 'Percentage';
  price: string | number;
  note?: string;
  is_active: boolean;
  created_at?: string;
}

export interface SystemSetting {
  id?: number;
  company_name: string;
  owner_name?: string;
  phone?: string;
  email?: string;
  address?: string;
  tax_number?: string;
  due_days: number;
  invoice_footer?: string;
  note?: string;
  updated_at?: string;
}

// 6. العدادات والقراءات (Meters & Readings)
export type MeterStatus = 'Active' | 'Inactive' | 'Maintenance';
export type MeterType = 'normal' | 'central';

export interface Meter {
  id: number;
  serial_number: string;
  brand?: string;
  installation_date?: string;
  status: MeterStatus;
  customer?: number | null;
  customer_name?: string;
  district?: number | null;
  district_name?: string;
  region_name?: string;
  address?: string;
  address_name?: string;
  customer_district?: string;
  meter_type: MeterType;
  meter_type_display?: string;
  current_reading: number;
  tariff?: number | null;
  tariff_name?: string;
  customer_phone?: string;
  created_at?: string;
  updated_at?: string;
}

export interface MeterReading {
  id: number;
  meter: number;
  meter_serial?: string;
  reader?: number | null;
  reader_name?: string | null;
  customer_id?: number;
  customer_name?: string;
  customer_district?: string;
  reading_date: string;
  value: number;
  previous_value: number;
  consumption?: number;
  status: 'Unsynced' | 'Billed';
  tariff_name?: string;
  tariff_price?: string | number;
  tariff_fixed_fee?: string | number;
  notes?: string;
  created_at?: string;
}

// 7. الفواتير (Invoices)
export type InvoiceStatus = 'Unpaid' | 'Partial' | 'Paid' | 'Cancelled';

export interface Invoice {
  id: number;
  invoice_number: string;
  customer: number;
  customer_name?: string;
  reading?: number | null;
  meter_serial?: string;
  reading_meter?: string;
  consumption?: number;
  reading_date?: string;
  current_reading?: number;
  previous_reading?: number;
  discount?: number | null;
  discount_name?: string;
  discount_amount: string | number;
  issue_date: string;
  due_date: string;
  subtotal: string | number;
  tax_amount: string | number;
  subscription_fee?: string | number;
  total_amount: string | number;
  remaining_amount: string | number;
  status: InvoiceStatus;
  customer_address?: string;
  customer_phone?: string;
  customer_civil_id?: string;
  customer_district?: string;
  previous_arrears?: number;
  created_at?: string;
}

// 8. سندات القبض والمدفوعات (Payments)
export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'Credit Card' | 'Check' | 'Balance';

export interface Payment {
  id: number;
  customer: number | null;
  customer_name?: string;
  invoice?: number | null;
  invoice_number?: string | null;
  amount: string | number;
  payment_method: PaymentMethod;
  payment_date: string;
  collected_by?: number | null;
  collector_name?: string | null;
  reference_number?: string;
  idempotency_key?: string;
  source_payment?: number | null;
  parent_payment?: number | null;
  note?: string;
  notes?: string;
  created_at?: string;
}

// 9. الخدمات الإضافية (Services)
export interface ServiceModel {
  id: number;
  name: string;
  service_price: string | number;
  status: 'Active' | 'Inactive';
  template?: string;
  note?: string;
}

export interface ServiceItem {
  id: number;
  customer: number;
  customer_name?: string;
  service_model: number;
  service_name?: string;
  service_price?: string | number;
  date_requested?: string;
  status: 'Pending' | 'Completed' | 'Cancelled';
  note?: string;
}

// 10. إحصائيات لوحة التحكم (Dashboard Stats)
export interface DashboardStats {
  total_customers: number;
  active_meters: number;
  total_meters: number;
  unpaid_invoices: number;
  total_invoices: number;
  total_collected: number;
  total_invoiced: number;
}
