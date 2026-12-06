import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Printer, 
  Edit3, 
  Trash2, 
  Plus, 
  Search, 
  Filter, 
  // Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  FileText,
  Layers,
  Eye
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { InvoiceFormModal } from '../components/forms/InvoiceFormModal';
import { Modal } from '../components/ui/Modal';
import { BillingPriceModal } from '../components/forms/BillingPriceModal';
import { InvoicePrintModal } from '../components/invoice/InvoicePrintModal';
import { useSearchParams } from 'react-router-dom';
import { toast, confirmDialog } from '../components/ui/Toast';
import { useDebounce } from '../hooks/useDebounce';
import type { Invoice, SystemSetting, PaginatedResponse } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Invoices() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Partial<Invoice> | null>(null);
  const [detailsInvoice, setDetailsInvoice] = useState<Invoice | null>(null);
  const [singlePrintInvoice, setSinglePrintInvoice] = useState<Invoice | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Unpaid' | 'Paid' | 'Partial'>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  useEffect(() => {
    const add = searchParams.get('add');
    const readingId = searchParams.get('readingId');

    if (add === 'true' && readingId) {
      setSelectedInvoice({ reading: Number(readingId) });
      setIsModalOpen(true);
      
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('add');
      newParams.delete('readingId');
      setSearchParams(newParams);
    }
  }, [searchParams, setSearchParams]);
  
  const { data: settings } = useQuery<SystemSetting>({
    queryKey: ['system-settings'],
    queryFn: () => api.get('billing/settings/').then((res) => res.data),
  });

  const debouncedSearch = useDebounce(searchTerm, 300);

  const { data: invoicesData, isLoading } = useQuery<PaginatedResponse<Invoice>>({
    queryKey: ['invoices', { page: currentPage, search: debouncedSearch, status: statusFilter }],
    queryFn: () => api.get('billing/', {
      params: {
        page: currentPage,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      }
    }).then((res) => res.data),
  });

  const { data: allInvoicesList } = useQuery<Invoice[]>({
    queryKey: ['all-invoices-print'],
    queryFn: () => api.get('billing/all_invoices/?page_size=200').then((res) => res.data?.results || res.data || []),
    enabled: isPrintModalOpen,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`billing/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['all-invoices-print'] });
      toast.success('تم حذف الفاتورة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف الفاتورة'));
    }
  });

  const handlePrint = (invoice: Invoice) => {
    setSinglePrintInvoice(invoice);
    setIsPrintModalOpen(true);
  };

  const handlePrintBatch = () => {
    setSinglePrintInvoice(null);
    setIsPrintModalOpen(true);
  };

  const handleEdit = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number, number: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف الفاتورة',
      message: `هل أنت متأكد من رغبتك في حذف الفاتورة رقم "${number}"؟ هذا الإجراء سيؤثر على قيود الحساب.`,
      confirmText: 'نعم، حذف الفاتورة',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleAdd = () => {
    setSelectedInvoice(null);
    setIsModalOpen(true);
  };

  const totalFilteredCount = invoicesData?.count ?? (Array.isArray(invoicesData) ? invoicesData.length : 0);
  const paginatedInvoices = invoicesData?.results ?? (Array.isArray(invoicesData) ? invoicesData : []);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-slate-800">
              إدارة الفواتير
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalFilteredCount} فاتورة 
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            إصدار ومتابعة فواتير استهلاك المياه، متابعة التحصيل، وطباعة كشوفات السداد الرسمية
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={handlePrintBatch}
            className="inline-flex items-center justify-center gap-2 border border-blue-400 bg-white hover:bg-blue-50 text-blue-600 font-medium text-xs px-3.5 py-2 rounded-md transition-colors "
            title="معاينة وطباعة الفواتير بفلاتر الشهر والحالة والفترة الزمنية"
          >
            <Printer size={16} />
            <span>طباعة الفواتير</span>
          </button>

          <button 
            onClick={() => setIsBillingModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 border border-blue-400 bg-white hover:bg-blue-50 text-blue-600 font-medium text-xs px-3.5 py-2 rounded-md transition-colors "
            title="إصدار فواتير لجميع القراءات غير المفوترة"
          >
            <Layers size={16} />
            <span>مزامنة سجلات القراءة</span>
          </button>

          <button 
            onClick={handleAdd}
            className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs  transition-colors "
          >
            <Plus size={16} />
            <span>إنشاء فاتورة جديدة</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث برقم الفاتورة أو اسم المشترك أو رقم العداد..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Status filter tabs */}
        <div className="flex items-center gap-2 self-stretch md:self-auto">
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
            <Filter size={14} /> الحالة:
          </span>
          <div className="flex bg-slate-100 p-1 rounded-md">
            {(['All', 'Unpaid', 'Paid', 'Partial'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === filter
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {filter === 'All' ? 'الكل' : filter === 'Unpaid' ? 'غير مسددة' : filter === 'Paid' ? 'مسددة' : 'سداد جزئي'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-sky-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل الفواتير...</p>
        </div>
      ) : totalFilteredCount === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد فواتير مسجلة مطابقة"
            description="لم يتم العثور على أي فاتورة تطابق خيارات التصفية والبحث المحددة."
            action={
              <button 
                onClick={handleAdd}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs  transition-colors "
              >
                <Plus size={16} /> إنشاء فاتورة جديدة
              </button>
            }
          />
        </div>
      ) : (
        <>
        <Table headers={['#', 'رقم الفاتورة', 'المشترك', 'العداد', 'الاستهلاك','اشتراك','المبلغ الإجمالي',  'تاريخ الإصدار',  'الحالة', 'الإجراءات']}>
          {paginatedInvoices.map((invoice: Invoice, idx: number) => (
            <TableRow key={invoice.id}>
              <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
              {/* Invoice Number */}
              <TableCell>
                <div className="flex items-center gap-2">
                  {/* <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
                    <FileText size={15} />
                  </div> */}
                  <span className="font-sans font-medium text-slate-900 text-[13px] ">
                    {invoice.invoice_number}
                  </span>
                </div>
              </TableCell>

              {/* Customer Name */}
              <TableCell className="font-medium text-slate-900 text-[13px]">
                {invoice.customer_name || 'غير محدد'}
              </TableCell>

              {/* Meter Serial */}
              <TableCell>
                <span className="font-sans font-medium text-xs bg-slate-100 text-slate-900 px-2 py-1 rounded border border-slate-200">
                  {invoice.meter_serial || invoice.reading_meter || 'غير محدد'}
                </span>
              </TableCell>

              {/* Consumption */}
              <TableCell>
                <span className="font-sans font-medium text-[13px] text-slate-900 inline-flex ">
                  {invoice.consumption || '-'}م³  
                </span>
              </TableCell>

              {/* Tax Amount */}
              <TableCell>
                <div className="font-sans font-medium text-slate-900 text-[13px]">
                  {invoice.tax_amount} 
                  <span className="text-[11px] text-slate-700 mr-0.5">ريال</span>
                </div>
              </TableCell>

              {/* Total Amount */}
              <TableCell>
                <div className="font-sans font-medium text-slate-900 text-[13px]">
                  {invoice.total_amount} 
                  <span className="text-[11px] text-slate-700 mr-0.5">ريال</span>
                </div>
              </TableCell>

              {/* Reading Date */}
              {/* <TableCell>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-mono">
                  <Calendar size={13} className="text-slate-400" />
                  {invoice.reading_date}
                </span>
              </TableCell> */}

              {/* Issue Date */}
              <TableCell>
                <span className="text-[13px] font-medium text-slate-900 font-sans">
                  {invoice.issue_date}
                </span>
              </TableCell>


              {/* Status */}
              <TableCell>
                <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border ${
                  invoice.status === 'Paid'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : invoice.status === 'Unpaid'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {invoice.status === 'Paid' ? (
                    <>
                      <CheckCircle2 size={12} className="text-emerald-500" />
                      <span>مسددة</span>
                    </>
                  ) : invoice.status === 'Unpaid' ? (
                    <>
                      <AlertCircle size={12} className="text-rose-500" />
                      <span>غير مسددة</span>
                    </>
                  ) : (
                    <>
                      <Clock size={12} className="text-amber-500" />
                      <span>سداد جزئي</span>
                    </>
                  )}
                </span>
              </TableCell>

              {/* Print Action */}
              {/* <TableCell>
                <button 
                  onClick={() => handlePrint(invoice)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-md border border-blue-200/80 transition-colors "
                  title="معاينة وطباعة الفاتورة بنموذج المؤسسة"
                >
                  <Printer size={14} className="text-blue-600" />
                  <span>طباعة</span>
                </button>
              </TableCell> */}

              {/* Actions */}
              <TableCell className="text-center">
                <TableActionMenu
                  items={[
                    {
                      label: 'عرض التفاصيل',
                      icon: <Eye size={14} className="text-sky-600" />,
                      onClick: () => setDetailsInvoice(invoice),
                    },
                    {
                      label: 'طباعة الفاتورة',
                      icon: <Printer size={14} className="text-blue-600" />,
                      onClick: () => handlePrint(invoice),
                    },
                    invoice.status === 'Unpaid' && {
                      label: 'تعديل الفاتورة',
                      icon: <Edit3 size={14} className="text-indigo-600" />,
                      onClick: () => handleEdit(invoice),
                    },
                    invoice.status === 'Unpaid' && {
                      label: 'حذف الفاتورة',
                      icon: <Trash2 size={14} className="text-rose-600" />,
                      variant: 'danger',
                      onClick: () => handleDelete(invoice.id, invoice.invoice_number),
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

      {/* Invoice Form Modal */}
      <InvoiceFormModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        invoice={selectedInvoice}
      />

      {/* Sync Readings / Bulk Billing Modal */}
      <BillingPriceModal 
        isOpen={isBillingModalOpen} 
        onClose={() => setIsBillingModalOpen(false)} 
        isBulk={true}
      />

      {/* Invoice Details Modal */}
      <Modal
        isOpen={!!detailsInvoice}
        onClose={() => setDetailsInvoice(null)}
        title="تفاصيل الفاتورة"
        subtitle={detailsInvoice?.invoice_number}
        icon={<FileText size={20} />}
        maxWidth="max-w-3xl"
      >
        {detailsInvoice && (
          <div className="space-y-5">
            {/* Status Banner */}
            <div className={`flex items-center justify-between p-4 rounded-lg border ${
              detailsInvoice.status === 'Paid'
                ? 'bg-emerald-50/70 border-emerald-200'
                : detailsInvoice.status === 'Unpaid'
                ? 'bg-rose-50/70 border-rose-200'
                : 'bg-amber-50/70 border-amber-200'
            }`}>
              <div className="flex items-center gap-2">
                {detailsInvoice.status === 'Paid' ? (
                  <CheckCircle2 size={20} className="text-emerald-500" />
                ) : detailsInvoice.status === 'Unpaid' ? (
                  <AlertCircle size={20} className="text-rose-500" />
                ) : (
                  <Clock size={20} className="text-amber-500" />
                )}
                <span className={`font-bold text-sm ${
                  detailsInvoice.status === 'Paid' ? 'text-emerald-700' :
                  detailsInvoice.status === 'Unpaid' ? 'text-rose-700' : 'text-amber-700'
                }`}>
                  {detailsInvoice.status === 'Paid' ? 'مسددة بالكامل' :
                   detailsInvoice.status === 'Unpaid' ? 'غير مسددة' : 'سداد جزئي'}
                </span>
              </div>
              <span className="font-sans font-medium text-xs text-slate-900 bg-white/80 px-2.5 py-1 rounded border border-slate-200">
              {detailsInvoice.invoice_number} #
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[13px] text-slate-900 block mb-0.5 font-bold">المشترك</span>
                <span className="text-base font-medium text-slate-800">{detailsInvoice.customer_name || 'غير محدد'}</span>
              </div>
              <div className="text-left">
                <span className="text-[13px] text-slate-900 block mb-0.5 font-bold">رقم العداد</span>
                <span className="text-[13px] font-sans font-medium bg-white px-2 py-1 rounded border border-slate-200 text-slate-800">
                  {detailsInvoice.meter_serial || detailsInvoice.reading_meter || 'غير محدد'}
                </span>
              </div>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-3">
              {/* Reading Date */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <p className="text-[13px] font-bold text-slate-900 mb-1.5">تاريخ القراءة</p>
                <p className="text-[13px] font-sans font-medium text-slate-800 ">{detailsInvoice.reading_date || 'غير محدد'}</p>
              </div>

              {/* Issue Date */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <p className="text-[13px] font-bold text-slate-900 mb-1.5">تاريخ الإصدار</p>
                <p className="text-[13px] font-sans font-medium text-slate-800 ">{detailsInvoice.issue_date || 'غير محدد'}</p>
              </div>

              {/* Due Date */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <p className="text-[13px] font-bold text-slate-900 mb-1.5">تاريخ الاستحقاق</p>
                <p className="text-[13px] font-sans font-medium text-slate-800 ">{detailsInvoice.due_date || 'غير محدد'}</p>
              </div>
              
              {/* Consumption */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <p className="text-[13px] font-bold text-slate-900 mb-1.5">الاستهلاك</p>
                <p className="text-[13px] font-sans font-medium text-slate-800">
                  {detailsInvoice.consumption ? `${detailsInvoice.consumption} م³` : 'غير محدد'}
                </p>
              </div>
            </div>

            {/* Financial Summary */}
            <div className="space-y-1">
              <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-lg p-5 text-white font-medim">
                <p className="text-[15px] font-bold uppercase mb-6">الملخص المالي</p>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">قيمة الاستهلاك</span>
                    <span className="font-sans text-sm">{detailsInvoice.subtotal} ريال</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">رسوم الاشتراك</span>
                    <span className="font-sans text-sm">{detailsInvoice.tax_amount} ريال</span>
                  </div>
                  <div className="flex items-center justify-between text-emerald-400">
                    <span className="text-sm"> {detailsInvoice.discount_name || 'الخصم'}</span>
                    <span className="font-sans text-sm">{Number(detailsInvoice.discount_amount).toFixed(2)} ريال</span>
                  </div>
                  {/* {detailsInvoice.discount_amount != null && Number(detailsInvoice.discount_amount) > 0 && (
                  )} */}
                  <div className="border-t border-slate-700 pt-2.5 flex items-center justify-between">
                    <span className="text-sm font-medium">المبلغ الإجمالي</span>
                    <span className="font-sans font-medium text-sm ">{detailsInvoice.total_amount} ريال</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 bg-gradient-to-br from-slate-800 to-slate-900 rounded-lg p-4 text-white ">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">المبلغ المدفوع</span>
                  <span className="font-sans text-sm">{Number(detailsInvoice.total_amount) - Number(detailsInvoice.remaining_amount)} ريال</span>

                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">المبلغ المتبقي</span>
                  <span className={`font-sans font-medium text-sm ${
                    Number(detailsInvoice.remaining_amount) > 0 ? 'text-rose-400' : ''
                  }`}>{Number(detailsInvoice.remaining_amount)} ريال</span>
                </div>
                {/* {detailsInvoice.remaining_amount != null && Number(detailsInvoice.remaining_amount) !== Number(detailsInvoice.total_amount) && (
                )} */}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => { 
                  handlePrint(detailsInvoice);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-lg shadow-sky-600/20 transition-colors "
              >
                <Printer size={16} />
                طباعة الفاتورة 
              </button>
              <button
                onClick={() => setDetailsInvoice(null)}
                className="inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm px-5 py-2.5 rounded-lg transition-all duration-200"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Invoice Print Modal with Smart Month & Period Filters */}
      <InvoicePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        invoices={allInvoicesList && allInvoicesList.length > 0 ? allInvoicesList : paginatedInvoices}
        initialSingleInvoice={singlePrintInvoice}
        settings={settings}
      />
    </div>
  );
}
