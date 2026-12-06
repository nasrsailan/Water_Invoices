import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Building2, 
  FileText, 
  Save, 
  Check, 
  Layers, 
  Tag, 
  Plus, 
  Edit3, 
  Trash2, 
  Sliders,
  Search, 
  Filter,
  // Wrench, 
  CheckCircle2, 
  // Clock, 
  XCircle,
  // Eye,

} from 'lucide-react';
import { TariffFormModal } from '../components/forms/TariffFormModal';
import { DiscountFormModal } from '../components/forms/DiscountFormModal';
import { toast, confirmDialog } from '../components/ui/Toast';
import type { SystemSetting, Tariff, Discount } from '../types';
import { getApiErrorMessage } from '../utils/apiError';
// import { TableActionMenu } from '../components/ui/Table';

export default function Settings() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'general' | 'tariffs' | 'discounts'>('general');
  const [saved, setSaved] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'True' | 'False'>('All');
  const [currentPage, setCurrentPage] = useState(1);

  // Modals state
  const [isTariffModalOpen, setIsTariffModalOpen] = useState(false);
  const [selectedTariff, setSelectedTariff] = useState<Tariff | null>(null);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [selectedDiscount, setSelectedDiscount] = useState<Discount | null>(null);

  // 1. Settings Query
  const { data: settings } = useQuery<SystemSetting>({
    queryKey: ['system-settings'],
    queryFn: () => api.get('billing/settings/').then(res => res.data),
  });

  // 2. Tariffs Query
  const { data: tariffs, isLoading: isTariffsLoading } = useQuery<Tariff[]>({
    queryKey: ['tariffs'],
    queryFn: () => api.get('billing/tariffs/').then(res => res.data?.results || res.data),
  });

  // 3. Discounts Query
  const { data: discounts, isLoading: isDiscountsLoading } = useQuery<Discount[]>({
    queryKey: ['discounts-list'],
    queryFn: () => api.get('billing/discounts/').then(res => res.data?.results || res.data),
  });

  // Form states for general settings
  const [companyName, setCompanyName] = useState('الإدارة العامة لتوزيع وفوترة المياه');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [dueDays, setDueDays] = useState('30');
  const [invoiceFooter, setInvoiceFooter] = useState('شكراً لتعاونكم في ترشيد استهلاك المياه والمحافظة على الموارد الطبيعية.');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (settings) {
      if (settings.company_name) setCompanyName(settings.company_name);
      if (settings.owner_name) setOwnerName(settings.owner_name);
      if (settings.phone) setPhone(settings.phone);
      if (settings.email) setEmail(settings.email);
      if (settings.address) setAddress(settings.address);
      if (settings.tax_number !== undefined) setTaxNumber(settings.tax_number || '');
      if (settings.due_days !== undefined) setDueDays(String(settings.due_days));
      if (settings.invoice_footer) setInvoiceFooter(settings.invoice_footer);
      if (settings.note) setNote(settings.note);
    }
  }, [settings]);

  const settingsMutation = useMutation({
    mutationFn: (data: Partial<SystemSetting>) => api.post('billing/settings/', data),
    onSuccess: (res: { data: SystemSetting }) => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      localStorage.setItem('company_name', res.data.company_name);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      toast.success('تم حفظ وتحديث إعدادات المنظومة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ الإعدادات'));
    }
  });

  const deleteTariffMutation = useMutation({
    mutationFn: (id: number) => api.delete(`billing/tariffs/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tariffs'] });
      toast.success('تم حذف التعريفة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف التعريفة لارتباطها بسجلات أخرى'));
    }
  });

  const deleteDiscountMutation = useMutation({
    mutationFn: (id: number) => api.delete(`billing/discounts/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['discounts-list'] });
      toast.success('تم حذف الخصم بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف الخصم'));
    }
  });

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    settingsMutation.mutate({
      company_name: companyName,
      owner_name: ownerName,
      phone: phone,
      email: email,
      address: address,
      tax_number: taxNumber,
      due_days: Number(dueDays) || 30,
      invoice_footer: invoiceFooter,
      note: note,
    });
  };

  const handleDeleteTariff = async (id: number, name: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف التعريفة',
      message: `هل أنت متأكد من رغبتك في حذف تعريفة "${name}"؟`,
      confirmText: 'نعم، حذف',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteTariffMutation.mutate(id);
    }
  };

  const handleDeleteDiscount = async (id: number, name: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف الخصم',
      message: `هل أنت متأكد من رغبتك في حذف الخصم "${name}"؟`,
      confirmText: 'نعم، حذف',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteDiscountMutation.mutate(id);
    }
  };

  // Filter Tariffs
  const filteredTariffs = tariffs?.filter((tar: Tariff) => {
    const matchesSearch = 
      tar.name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' ? true : (statusFilter === 'True' ? tar.is_active : !tar.is_active);
    return Boolean(matchesSearch && matchesStatus);
  });

  const totalFilteredCount = filteredTariffs?.length || 0;
  const paginatedTariffs = filteredTariffs?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];


  // Filter Discounts
  const filteredDiscounts = discounts?.filter((dis: Discount) => {
    const matchesSearch = 
      dis.name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' ? true : (statusFilter === 'True' ? dis.is_active : !dis.is_active);
    return Boolean(matchesSearch && matchesStatus);
  });

  const totaldisFilteredCount = filteredDiscounts?.length || 0;
  const paginatedDiscounts = filteredDiscounts?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];

  return (
    <div className="space-y-4 animate-in fade-in duration-300 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-slate-800">
              إعدادات المنظومة
            </h1>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              تهيئة النظام وباقات الأسعار
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            إدارة بيانات الجهة، خطط التعريفات ورسوم الاشتراك الشهري، وقوائم التخفيضات المالية
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'tariffs' ? (
            <button 
              onClick={() => { setSelectedTariff(null); setIsTariffModalOpen(true); }}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3 py-2 rounded-md transition-colors"
            >
              <Plus size={14} />إضافة تعريفة جديدة
            </button>
          ) :activeTab === 'discounts'? (
            <button
              onClick={() => { setSelectedDiscount(null); setIsDiscountModalOpen(true); }}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3 py-2 rounded-md transition-colors"
            >
              <Plus size={15} />
              <span>إضافة بند خصم جديد</span>
            </button>
          ):(' ')}
        </div>

        {saved && (
          <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 px-4 py-2 rounded-md text-xs font-bold animate-in fade-in duration-200">
            <Check size={16} className="text-emerald-500" />
            <span>تم حفظ التغييرات بنجاح!</span>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('general')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'general'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Sliders size={15} />
          <span>بيانات المنشأة والفوترة</span>
        </button>

        <button
          onClick={() => setActiveTab('tariffs')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'tariffs'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Layers size={15} />
          <span>باقات التعريفات والاشتراكات ({tariffs?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('discounts')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'discounts'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Tag size={15} />
          <span>أنواع الخصومات والتخفيضات ({discounts?.length || 0})</span>
        </button>
      </div>

      {/* TAB 1: GENERAL SETTINGS */}
      {activeTab === 'general' && (
        <form onSubmit={handleSaveSettings} className="space-y-5">
          {/* Section 1: Company Profile */}
          <div className="bg-white rounded-md p-5 border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                <Building2 size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">هوية وبيانات المنشأة</h3>
                <p className="text-xs text-slate-500">تظهر هذه البيانات في ترويسة الفواتير وسندات القبض والكشوفات الرسمية</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">اسم المنشأة أو المشروع</label>
                <input 
                  type="text" 
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">اسم المالك / المدير المسؤول</label>
                <input 
                  type="text" 
                  value={ownerName}
                  placeholder="اسم المالك أو المسؤول"
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">رقم الهاتف / التواصل</label>
                <input 
                  type="text" 
                  value={phone}
                  placeholder="هاتف الإدارة أو خدمة العملاء"
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all text-right" 
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">البريد الإلكتروني</label>
                <input 
                  type="email" 
                  value={email}
                  placeholder="info@company.com"
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all text-right" 
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">العنوان المقر الرئيسي</label>
                <input 
                  type="text" 
                  value={address}
                  placeholder="المدينة، الشارع، المبنى"
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">الرقم الضريبي أو السجل التجاري</label>
                <input 
                  type="text" 
                  value={taxNumber}
                  placeholder="300000000000003"
                  onChange={(e) => setTaxNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all text-right" 
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Invoicing Policies */}
          <div className="bg-white rounded-md p-5 border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                <FileText size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">سياسات وإعدادات الفوترة</h3>
                <p className="text-xs text-slate-500">مدة استحقاق الفواتير الصادرة والنصوص الثابتة</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">مهلة الاستحقاق الافتراضية للفواتير (بالأيام)</label>
                <input 
                  type="number" 
                  value={dueDays}
                  onChange={(e) => setDueDays(e.target.value)}
                  className="w-full sm:w-64 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all text-right font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ملاحظات تذييل الفاتورة الرسمية</label>
                <textarea 
                  rows={2}
                  value={invoiceFooter}
                  onChange={(e) => setInvoiceFooter(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ملاحظات داخلية للنظام</label>
                <textarea 
                  rows={2}
                  value={note}
                  placeholder="أي ملاحظات إضافية خاصة بإدارة المنظومة..."
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={settingsMutation.isPending}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-5 py-2.5 rounded-md transition-colors disabled:opacity-50 shadow-xs"
            >
              <Save size={15} />
              <span>{settingsMutation.isPending ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: TARIFFS MANAGEMENT */}
      {activeTab === 'tariffs' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="بحث باسم التعريفة..."
                className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Status tabs */}
            <div className="flex items-center gap-2 self-stretch md:self-auto">
              <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Filter size={12} /> الحالة:
              </span>
              <div className="flex bg-slate-100 p-0.5 rounded-lg">
                {([
                  { key: 'All', label: 'الكل' },
                  { key: 'True', label: 'نشطة' },
                  { key: 'False', label: 'موقوفة' },
                ] as const).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => { setStatusFilter(tab.key); setCurrentPage(1); }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                      statusFilter === tab.key
                        ? 'bg-white text-slate-800 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table */}
          {isTariffsLoading ? (
            <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
              <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-sky-500 border-t-transparent" />
              <p className="text-xs text-slate-500 mt-2">جاري تحميل باقات التعريفات...</p>
            </div>
          ) : !filteredTariffs || filteredTariffs.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              <TableEmptyState
                title="لا توجد باقات تعريفات مطابقة"
                description="لم يتم العثور على أي باقة تطابق معايير البحث المحددة."
                action={
                  <button 
                    onClick={() => { setSelectedTariff(null); setIsTariffModalOpen(true); }}
                    className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3 py-2 rounded-md transition-colors"
                  >
                    <Plus size={14} />إضافة تعريفة جديدة
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <Table headers={['#', 'اسم الباقة', 'سعر الوحدة', 'رسوم الاشتراك','العدادات المرتبطة','الحالة', 'الإجراءات']}>
                {paginatedTariffs.map((tar: Tariff, idx: number) => {
                  // const statusInfo = getStatusBadge(tar.status);
                  // const Icon = statusInfo.icon;
                  return (
                    <TableRow key={tar.id}>
                      <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
                      
                      {/* Customer */}
                      <TableCell>
                        <div className="font-medium text-slate-900 text-[13px]">
                          {tar.name}
                        </div>
                      </TableCell>

                      {/* Price */}
                      <TableCell>
                        <span className="font-sans font-medium text-slate-900 text-[13px]">
                          {tar.price} <span className="text-[11px] text-slate-700">ريال</span>
                        </span>
                      </TableCell>

                      {/* Price */}
                      <TableCell>
                        <span className="font-sans font-medium text-slate-900 text-[13px]">
                          {tar.fixed_fee} <span className="text-[11px] text-slate-700">ريال</span>
                        </span>
                      </TableCell>

                      {/* Meters */}
                      <TableCell>
                        <span className="font-sans font-medium text-slate-900 text-[13px]">
                          {tar.meters_count} عداد
                        </span>
                      </TableCell>

                      {/* Status */}
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded border ${
                          tar.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {tar.is_active ? (
                            <>
                              <CheckCircle2 size={11} className="text-emerald-500" />
                              <span>نشط</span>
                            </>
                          ) : (
                            <>
                              <XCircle size={11} className="text-rose-500" />
                              <span>موقوف</span>
                            </>
                          )}
                        </span>
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-center">
                        <TableActionMenu
                          items={[
                            {
                              label: 'تعديل الباقة',
                              icon: <Edit3 size={14} className="text-blue-600" />,
                              onClick: () => { setSelectedTariff(tar); setIsTariffModalOpen(true); },
                            },
                            {
                              label: 'حذف الباقة',
                              icon: <Trash2 size={14} className="text-rose-600" />,
                              variant: 'danger',
                              onClick: () => handleDeleteTariff(tar.id, tar.name),
                            },
                          ]}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Table>

              {totalFilteredCount > PAGE_SIZE && (
                <TablePagination
                  currentPage={currentPage}
                  totalItems={totalFilteredCount}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                />
              )}
            </>
          )}
        </div>
      )}
      
      {/* TAB 3: DISCOUNT MANAGEMENT */}
      {activeTab === 'discounts' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="بحث باسم الخصم..."
                className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Status tabs */}
            <div className="flex items-center gap-2 self-stretch md:self-auto">
              <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Filter size={12} /> الحالة:
              </span>
              <div className="flex bg-slate-100 p-0.5 rounded-lg">
                {([
                  { key: 'All', label: 'الكل' },
                  { key: 'True', label: 'نشطة' },
                  { key: 'False', label: 'موقوفة' },
                ] as const).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => { setStatusFilter(tab.key); setCurrentPage(1); }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                      statusFilter === tab.key
                        ? 'bg-white text-slate-800 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table */}
          {isDiscountsLoading ? (
            <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
              <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-sky-500 border-t-transparent" />
              <p className="text-xs text-slate-500 mt-2">جاري تحميل بنود الخصومات...</p>
            </div>
          ) : !filteredDiscounts || filteredDiscounts.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              <TableEmptyState
                title="لا توجد خصومات مطابقة"
                description="لم يتم العثور على أي خصم يطابق معايير البحث المحددة."
                action={
                  <button 
                    onClick={() => { setSelectedDiscount(null); setIsDiscountModalOpen(true); }}
                    className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3 py-2 rounded-md transition-colors"
                  >
                    <Plus size={14} />إضافة خصم جديد
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <Table headers={['#', 'اسم الخصم', 'نوع الخصم', 'قيمة الخصم','الحالة', 'الإجراءات']}>
                {paginatedDiscounts.map((dis: Discount, idx: number) => {
                  return (
                    <TableRow key={dis.id}>
                      <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
                      
                      {/* Discount Name */}
                      <TableCell>
                        <div className="font-medium text-slate-900 text-[13px]">
                          {dis.name}
                        </div>
                      </TableCell>

                      {/* Discount Type */}
                      <TableCell>
                        <span className="font-sans font-medium text-slate-900 text-[13px]">
                        {dis.discount_type === 'Percentage' ? 'نسبة مئوية' : 'مبلغ مقطوع'}
                        </span>
                      </TableCell>

                      {/* Discount Price */}
                      <TableCell>
                        <span className="font-sans font-medium text-slate-900 text-[13px]">
                          {dis.price}<span className="text-[11px] text-slate-700 font-sans">{dis.discount_type === 'Percentage' ? ' %' : ' ريال'}</span>
                        </span>
                      </TableCell>

                      {/* Status */}
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded border ${
                          dis.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {dis.is_active ? (
                            <>
                              <CheckCircle2 size={11} className="text-emerald-500" />
                              <span>نشط</span>
                            </>
                          ) : (
                            <>
                              <XCircle size={11} className="text-rose-500" />
                              <span>موقوف</span>
                            </>
                          )}
                        </span>
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-center">
                        <TableActionMenu
                          items={[
                            {
                              label: 'تعديل الباقة',
                              icon: <Edit3 size={14} className="text-blue-600" />,
                              onClick: () => { setSelectedDiscount(dis); setIsDiscountModalOpen(true); },
                            },
                            {
                              label: 'حذف الباقة',
                              icon: <Trash2 size={14} className="text-rose-600" />,
                              variant: 'danger',
                              onClick: () => handleDeleteDiscount(dis.id, dis.name),
                            },
                          ]}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Table>

              {totaldisFilteredCount > PAGE_SIZE && (
                <TablePagination
                  currentPage={currentPage}
                  totalItems={totaldisFilteredCount}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                />
              )}
            </>
          )}
        </div>
      )}


      {/* Modals */}
      <TariffFormModal
        isOpen={isTariffModalOpen}
        onClose={() => setIsTariffModalOpen(false)}
        tariff={selectedTariff}
      />

      <DiscountFormModal
        isOpen={isDiscountModalOpen}
        onClose={() => setIsDiscountModalOpen(false)}
        discount={selectedDiscount}
      />
    </div>
  );
}
