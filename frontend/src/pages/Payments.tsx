import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  Filter, 
  // CreditCard, 
  // Banknote, 
  // Landmark, 
  // FileCheck, 
  // Calendar,
  Eye,
  Lock,
  Receipt
} from 'lucide-react';
import { useState } from 'react';
import { PaymentFormModal } from '../components/forms/PaymentFormModal';
import { Modal } from '../components/ui/Modal';
import { toast, confirmDialog } from '../components/ui/Toast';
import { useDebounce } from '../hooks/useDebounce';
import type { Payment, PaginatedResponse } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Payments() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [detailsPayment, setDetailsPayment] = useState<Payment | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const debouncedSearch = useDebounce(searchTerm, 300);
  const queryClient = useQueryClient();

  const { data: paymentsData, isLoading } = useQuery<PaginatedResponse<Payment>>({
    queryKey: ['payments', { page: currentPage, search: debouncedSearch, method: methodFilter }],
    queryFn: () => api.get('payments/', {
      params: {
        page: currentPage,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        payment_method: methodFilter !== 'All' ? methodFilter : undefined,
      }
    }).then((res) => res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`payments/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      toast.success('تم حذف سند التحصيل وتحديث أرصدة المشترك بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف سند التحصيل'));
    }
  });

  const handleEdit = (payment: Payment) => {
    setSelectedPayment(payment);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف السند',
      message: 'هل أنت متأكد من حذف عملية التحصيل هذه؟ سيتم تحديث حالة الفاتورة ورصيد العميل تلقائياً.',
      confirmText: 'نعم، حذف السند',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleAdd = () => {
    setSelectedPayment(null);
    setIsModalOpen(true);
  };

  const totalFilteredCount = paymentsData?.count ?? (Array.isArray(paymentsData) ? paymentsData.length : 0);
  const paginatedPayments = paymentsData?.results ?? (Array.isArray(paymentsData) ? paymentsData : []);

  const renderMethodBadge = (method: string) => {
    switch (method) {
      case 'Cash':
        return (
            <span className="text-[13px] font-medium text-slate-900 ">نقداً</span>
        );
      case 'Bank Transfer':
        return (
            <span className="text-[13px] font-medium  text-slate-900 ">تحويل بنكي</span>
        );
      case 'Credit Card':
        return (
            <span className="text-[13px] font-medium  text-slate-900 ">بطاقة ائتمان</span>
        );
      case 'Check':
        return (
            <span className="text-[13px] font-medium  text-slate-900 "> شيك مصرفي</span>
        );
      default:
        return (
            <span>{method || 'أخرى'}</span>
        );
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header & Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-slate-800">
              المدفوعات وسجل التحصيل
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalFilteredCount} سند قبض
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            إثبات سندات القبض والتحصيل، ربط الدفعات بالفواتير، ومتابعة الأرصدة البنكية
          </p>
        </div>

        <button 
          onClick={handleAdd}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors "
        >
          <Plus size={16} />
          <span>تسجيل سند قبض جديد</span>
        </button>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث برقم الفاتورة، المشترك، أو الرقم المرجعي..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Payment Method filter tabs */}
        <div className="flex items-center gap-2 self-stretch md:self-auto">
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
            <Filter size={14} /> الطريقة:
          </span>
          <div className="flex bg-slate-100 p-1 rounded-md">
            {[
              { label: 'الكل', value: 'All' },
              { label: 'نقداً', value: 'Cash' },
              { label: 'تحويل', value: 'Bank Transfer' },
              { label: 'بطاقة', value: 'Credit Card' },
            ].map((tab) => (
              <button
                key={tab.value}
                onClick={() => setMethodFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  methodFilter === tab.value
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-emerald-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل سجلات التحصيل...</p>
        </div>
      ) : totalFilteredCount === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد سندات قبض مطابقة"
            description="لم يتم العثور على أي عملية سداد أو تحصيل مطابقة لمعايير البحث الحالية."
            action={
              <button 
                onClick={handleAdd}
                className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors "
              >
                <Plus size={16} />
                <span>تسجيل سند قبض جديد</span>
              </button>
            }
          />
        </div>
      ) : (
        <>
        <Table headers={['#', 'المشترك', 'الفاتورة المسددة', 'المبلغ المحصل', 'وسيلة الدفع',  'رقم المرجع / الإيصال', 'المحصل','تاريخ التحصيل', 'الإجراءات']}>
          {paginatedPayments.map((payment: Payment, idx: number) => (
            <TableRow key={payment.id}>
              <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />

              {/* Customer */}
              <TableCell className="text-[13px] font-medium text-slate-900">
                {payment.customer_name || 'غير محدد'}
              </TableCell>

              {/* Invoice Number */}
              <TableCell>
                <span className="font-sans font-medium text-slate-900 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200 text-xs">
                  {payment.invoice_number || 'دفعة على الحساب'}
                </span>
              </TableCell>

              {/* Amount */}
              <TableCell >
                  <span className="text-[13px] font-medium font-sans text-slate-900">{payment.amount}</span>
                  <span className="text-[11px] text-slate-700 mr-0.5">ريال</span>
              </TableCell>

              {/* Method */}
              <TableCell>
                {renderMethodBadge(payment.payment_method)}
              </TableCell>

              {/* Reference Number */}
              <TableCell>
                <span className="font-sans font-medium text-[13px] text-slate-900">
                  {payment.reference_number || '-'}
                </span>
              </TableCell>

              {/* Collected By */}
              <TableCell className="text-[13px] font-medium text-slate-900">
                {payment.collected_by || 'النظام المركزي'}
              </TableCell>

              {/* Date */}
              <TableCell>
                <span className=" text-[13px] font-medium text-slate-900 font-sans">
                  {/* <Calendar size={13} className="text-slate-400" /> */}
                  {payment.payment_date}
                </span>
              </TableCell>

              {/* Actions */}
              <TableCell className="text-center">
                <TableActionMenu
                  items={[
                    {
                      label: 'عرض تفاصيل السند',
                      icon: <Eye size={14} className="text-sky-600" />,
                      onClick: () => setDetailsPayment(payment),
                    },
                    {
                      label: payment.payment_method === 'Balance' ? 'تعديل السند (محمي)' : 'تعديل السند',
                      icon: payment.payment_method === 'Balance' ? <Lock size={14} className="text-amber-500" /> : <Edit3 size={14} className="text-blue-600" />,
                      disabled: payment.payment_method === 'Balance',
                      tooltip: payment.payment_method === 'Balance' ? 'سند موازنة آلي محمي من التعديل' : undefined,
                      onClick: () => handleEdit(payment),
                    },
                    {
                      label: payment.payment_method === 'Balance' ? 'حذف السند (محمي)' : 'حذف السند',
                      icon: payment.payment_method === 'Balance' ? <Lock size={14} className="text-amber-500" /> : <Trash2 size={14} className="text-rose-600" />,
                      variant: 'danger',
                      disabled: payment.payment_method === 'Balance',
                      tooltip: payment.payment_method === 'Balance' ? 'سند موازنة آلي محمي من الحذف' : undefined,
                      onClick: () => handleDelete(payment.id),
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

      {/* Payment Form Modal */}
      <PaymentFormModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        payment={selectedPayment}
      />

      {/* Payment Details Modal */}
      {detailsPayment && (
        <Modal
          isOpen={!!detailsPayment}
          onClose={() => setDetailsPayment(null)}
          title={`تفاصيل سند التحصيل #${detailsPayment.id}`}
          subtitle={`سند قبض مالي لصالح المشترك ${detailsPayment.customer_name || 'غير محدد'}`}
          icon={<Receipt size={20} className="text-emerald-600" />}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-right">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[13px] text-slate-900 block mb-0.5 font-bold">المشترك</span>
                <span className="text-[15px] font-medium text-slate-800">{detailsPayment.customer_name || 'غير محدد'}</span>
              </div>
              <div>
                <span className="text-[13px] text-slate-900 block mb-0.5 font-bold">المبلغ المحصل</span>
                <span className="text-[13px] font-sans font-medium bg-white px-2 py-1 rounded border border-slate-200 text-slate-800">
                  {detailsPayment.amount || 0} ريال               
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 ">
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">الفاتورة المرتبطة</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">
                  {detailsPayment.invoice_number ? `#${detailsPayment.invoice_number}` : 'دفعة حرة على الحساب'}
                </span>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">طريقة الدفع</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsPayment.payment_method}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">رقم المرجع / الإيصال</span>
                <span className="text-[13px] font-sans font-medium text-slate-800">{detailsPayment.reference_number || '-'}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">تاريخ التحصيل</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsPayment.payment_date}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">السند الأصلي المرتبط</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">
                  {detailsPayment.source_payment || detailsPayment.parent_payment ? `#${detailsPayment.source_payment || detailsPayment.parent_payment}` : 'سند رئيسي مباشر'}
                </span>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">المحصل</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsPayment.collected_by || 'النظام المركزي'}</span>
              </div>
            </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">ملاحظات</span>
                <p className="text-[13px] text-slate-800 font-medium">{detailsPayment.note || detailsPayment.notes || 'لا يوجد ملاحظة'}</p>
              </div>

            {/* {detailsPayment.notes && (
            )} */}

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailsPayment(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
