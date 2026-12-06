import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Droplets, 
  Search, 
  Phone, 
  MapPin, 
  Filter, 
  CheckCircle2, 
  XCircle,
  Eye,
  User
} from 'lucide-react';
import { useState } from 'react';
import { CustomerFormModal } from '../components/forms/CustomerFormModal';
import { Modal } from '../components/ui/Modal';
import { useNavigate } from 'react-router-dom';
import { toast, confirmDialog } from '../components/ui/Toast';
import { useDebounce } from '../hooks/useDebounce';
import type { Customer, PaginatedResponse } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Customers() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [detailsCustomer, setDetailsCustomer] = useState<Customer | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [currentPage, setCurrentPage] = useState(1);
  
  const debouncedSearch = useDebounce(searchTerm, 300);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: customerData, isLoading } = useQuery<PaginatedResponse<Customer>>({
    queryKey: ['customers', { page: currentPage, search: debouncedSearch, status: statusFilter }],
    queryFn: () => api.get('customers/', {
      params: {
        page: currentPage,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      }
    }).then((res) => res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`customers/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('تم حذف المشترك بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف المشترك لوجود فواتير أو عدادات مرتبطة به'));
    }
  });

  const handleEdit = (customer: Customer) => {
    setSelectedCustomer(customer);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number, name: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف المشترك',
      message: `هل أنت متأكد من رغبتك في حذف المشترك "${name}"؟ قد يؤثر ذلك على سجلات العدادات والفواتير التابعة له.`,
      confirmText: 'نعم، حذف المشترك',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleAdd = () => {
    setSelectedCustomer(null);
    setIsModalOpen(true);
  };

  const handleAddMeter = (customerId: number) => {
    navigate(`/meters?add=true&customerId=${customerId}`);
  };

  const totalFilteredCount = customerData?.count ?? (Array.isArray(customerData) ? customerData.length : 0);
  const paginatedCustomers = customerData?.results ?? (Array.isArray(customerData) ? customerData : []);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-800">
              إدارة المشتركين
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalFilteredCount} مشترك
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            سجل بيانات المشتركين، أرقام الهوية، عناوين التوصيل وحالة الاشتراكات
          </p>
        </div>

        <button 
          onClick={handleAdd} 
          className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
        >
          <Plus size={16} />
          <span>إضافة مشترك جديد</span>
        </button>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search input */}
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث بالاسم، المنطقة ، أو الهاتف..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Status filter tabs */}
        <div className="flex items-center gap-2 self-stretch md:self-auto">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
            <Filter size={12} /> الحالة:
          </span>
          <div className="flex bg-slate-100 p-0.5 rounded-lg">
            {(['All', 'Active', 'Inactive'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                  statusFilter === filter
                    ? 'bg-white text-slate-800 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {filter === 'All' ? 'الكل' : filter === 'Active' ? 'النشطين' : 'الموقوفين'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-md h-7 w-7 border-3 border-sky-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل سجلات المشتركين...</p>
        </div>
      ) : totalFilteredCount === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد بيانات مشتركين مطابقة"
            description="لم يتم العثور على أي مشترك يطابق معايير البحث المحددة حالياً."
            action={
              <button 
                onClick={handleAdd}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
              >
                <Plus size={14} /> إضافة مشترك جديد
              </button>
            }
          />
        </div>
      ) : (
        <>
        <Table headers={['#', 'المشترك', 'رقم الهاتف', 'المنطقة / الحي','تاريخ الاشتراك', 'حالة الحساب', 'العدادات', 'الإجراءات']}>
          {paginatedCustomers.map((customer: Customer, idx: number) => (
            <TableRow  key={customer.id}>
              <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
              {/* Name & Avatar */}
              <TableCell>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-sky-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                    {customer.name?.slice(0, 2) || 'مشترك'}
                  </div>
                  <div>
                    <div className=" font-medium text-slate-900 text-[13px]">{customer.name}</div>
                    <div className="text-[10px] text-slate-400">مشترك #{customer.id}</div>
                  </div>
                </div>
              </TableCell>

              {/* Civil ID */}
              {/* <TableCell className="font-mono text-slate-700 text-xs font-medium">
                {customer.civil_id || '-'}
              </TableCell> */}

              {/* Phone */}
              <TableCell>
                <span className="font-sans inline-flex  gap-1 text-[13px] text-slate-900 font-medium" dir="ltr">
                  <Phone size={12} className="text-slate-400 " />
                  {customer.phone || '-'}
                </span>
              </TableCell>

              {/* District */}
              <TableCell>
                <span className="font-medium inline-flex items-center gap-1 text-[12px] text-slate-900 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                  <MapPin size={11} className="text-sky-600" />
                  {customer.district_name  || 'غير محدد'}
                </span>
              </TableCell>

              {/* installed_date */}
              <TableCell>
                <span className="text-[13px] text-slate-900 font-sans font-medium">
                  {customer.installed_date || 'غير محدد'}
                </span>
              </TableCell>

              {/* Status */}
              <TableCell>
                <span className={`inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded border ${
                  customer.status === 'Active'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}>
                  {customer.status === 'Active' ? (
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


              {/* Add Meter Action */}
              <TableCell>
                <button 
                  onClick={() => handleAddMeter(customer.id)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 px-2 py-1 rounded border border-sky-200 transition-colors"
                  title="ربط عداد جديد بهذا المشترك"
                >
                  <Droplets size={12} className="text-sky-600" />
                  <span>ربط عداد</span>
                </button>
              </TableCell>

              {/* Actions */}
              <TableCell className="text-center ">
                <TableActionMenu
                  items={[
                    {
                      label: 'عرض التفاصيل',
                      icon: <Eye size={14} className="text-sky-600" />,
                      onClick: () => setDetailsCustomer(customer),
                    },
                    {
                      label: 'تعديل المشترك',
                      icon: <Edit3 size={14} className="text-blue-600" />,
                      onClick: () => handleEdit(customer),
                    },
                    {
                      label: 'حذف المشترك',
                      icon: <Trash2 size={14} className="text-rose-600" />,
                      variant: 'danger',
                      onClick: () => handleDelete(customer.id, customer.name),
                    },
                  ]}
                />
              </TableCell>
            </TableRow>
          ))}
        </Table>
        <TablePagination
          currentPage={currentPage}
          totalItems={totalFilteredCount}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </>
      )}

      {/* Customer Form Modal */}
      <CustomerFormModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        customer={selectedCustomer}
      />

      {/* Customer Details Modal */}
      <Modal
        isOpen={!!detailsCustomer}
        onClose={() => setDetailsCustomer(null)}
        title=" تفاصيل المشترك"
        subtitle={detailsCustomer?.name}
        icon={<User size={20} />}
        maxWidth="max-w-2xl"
      >
        {detailsCustomer && (
          <div className="space-y-4 text-right">
            {/* Header Card */}
            <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <h4 className="text-base font-bold text-slate-900">{detailsCustomer.name}</h4>
                {detailsCustomer.en_name && (
                  <p className="text-[13px] text-slate-900 font-sans">{detailsCustomer.en_name}</p>
                )}
                <p className="text-[13px] text-slate-900 mt-1 font-sans">رقم الهوية: {detailsCustomer.civil_id || 'غير متوفر'}</p>
              </div>
              <span className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded border ${
                detailsCustomer.status === 'Active'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}>
                {detailsCustomer.status === 'Active' ? 'حساب نشط' : 'حساب موقوف'}
              </span>
            </div>

            {/* Financial Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4  gap-3 ">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold block">الرصيد المتاح (دائن)</span>
                <span className="text-[13px] font-medium font-sans text-emerald-700">{detailsCustomer.account_balance ?? 0} ريال</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold block">المتبقي عليه (مدين)</span>
                <span className="text-[13px] font-medium font-sans text-rose-700">{detailsCustomer.total_outstanding ?? 0} ريال</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold  block">إجمالي المسدد</span>
                <span className="text-[13px] font-medium font-sans text-sky-700">{detailsCustomer.total_paid ?? 0} ريال</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold block">إجمالي المفوتر</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsCustomer.total_invoiced ?? 0} ريال</span>
              </div>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">رقم الهاتف:</span>
                  <span className="font-sans font-medium text-[13px] text-slate-800">{detailsCustomer.phone || '-'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">البريد الإلكتروني:</span>
                  <span className="font-medium text-slate-800 text-[13px]">{detailsCustomer.email || '-'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">تاريخ الاشتراك:</span>
                  <span className="font-sans font-medium text-slate-800 text-[13px]">{detailsCustomer.installed_date || '-'}</span>
                </div>
              </div>

              <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">الحي والمنطقة:</span>
                  <span className="font-medium text-slate-800 text-[13px]">{detailsCustomer.district_name || 'غير محدد'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">العنوان بالتفصيل:</span>
                  <span className="font-medium text-slate-800 text-[13px]">{detailsCustomer.address || '-'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">عدد العدادات:</span>
                  <span className="font-medium text-slate-800 text-[13px]">{detailsCustomer.meters_count ?? 0} عداد</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
