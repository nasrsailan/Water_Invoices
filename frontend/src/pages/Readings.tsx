import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Receipt, 
  Calendar, 
  Filter, 
  Layers, 
  CheckCircle2, 
  // Droplet,
  Eye
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { MeterReadingFormModal } from '../components/forms/MeterReadingFormModal';
import { BillingPriceModal } from '../components/forms/BillingPriceModal';
import { Modal } from '../components/ui/Modal';
import { useSearchParams } from 'react-router-dom';
import { toast, confirmDialog } from '../components/ui/Toast';
import type { MeterReading } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Readings() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [isBulk, setIsBulk] = useState(false);
  const [selectedReading, setSelectedReading] = useState<Partial<MeterReading> | null>(null);
  const [detailsReading, setDetailsReading] = useState<MeterReading | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Billed'>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  useEffect(() => {
    const add = searchParams.get('add');
    const meterId = searchParams.get('meterId');

    if (add === 'true' && meterId) {
      setSelectedReading({ meter: Number(meterId) });
      setIsModalOpen(true);
      
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('add');
      newParams.delete('meterId');
      setSearchParams(newParams);
    }
  }, [searchParams, setSearchParams]);

  const { data, isLoading } = useQuery<MeterReading[]>({
    queryKey: ['readings'],
    queryFn: () => api.get('meters/readings/').then((res) => res.data.results || res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`meters/readings/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['readings'] });
      toast.success('تم حذف القراءة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف القراءة لوجود فواتير تم إصدارها بناءً عليها'));
    }
  });

  const handleEdit = (reading: MeterReading) => {
    setSelectedReading(reading);
    setIsBulk(false);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف القراءة',
      message: 'هل أنت متأكد من رغبتك في حذف هذه القراءة؟',
      confirmText: 'نعم، حذف القراءة',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleBill = (reading: MeterReading) => {
    setSelectedReading(reading);
    setIsBulk(false);
    setIsBillingModalOpen(true);
  };

  const handleBulkBill = () => {
    setSelectedReading(null);
    setIsBulk(true);
    setIsBillingModalOpen(true);
  };

  const handleAdd = () => {
    setSelectedReading(null);
    setIsBulk(false);
    setIsModalOpen(true);
  };

  const filteredReadings = data?.filter((reading: MeterReading) => {
    const matchesSearch = 
      reading.meter_serial?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reading.reader_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reading.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reading.customer_district?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = 
      statusFilter === 'All' ? true :
      statusFilter === 'Billed' ? reading.status === 'Billed' :
      reading.status !== 'Billed';

    return Boolean(matchesSearch && matchesStatus);
  });

  const totalFilteredCount = filteredReadings?.length || 0;
  const paginatedReadings = filteredReadings?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];

  const totalCount = data?.length || 0;
  const unbilledCount = data?.filter((r: MeterReading) => r.status !== 'Billed')?.length || 0;

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-slate-800">
              سجل قراءات العدادات
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalCount} قراءة مسجلة
            </span>
            {unbilledCount > 0 && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
                {unbilledCount} بانتظار الفوترة
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            تسجيل قراءات الاستهلاك الدورية، حساب الفروقات التراكمية، وإصدار الفواتير
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={handleBulkBill}
            className="inline-flex items-center justify-center gap-2 border border-blue-400 bg-white hover:bg-blue-50 text-blue-600 font-medium text-xs px-3.5 py-2 rounded-md transition-colors "
          >
            <Layers size={16} />
            <span>إصدار فواتير جماعية</span>
          </button>

          <button 
            onClick={handleAdd}
            className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs  transition-colors "
          >
            <Plus size={16} />
            <span>تسجيل قراءة جديدة</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث برقم العداد أو اسم المشترك..."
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
            {(['All', 'Pending', 'Billed'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === filter
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {filter === 'All' ? 'الكل' : filter === 'Pending' ? 'بانتظار الفوترة' : 'تمت الفوترة'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-sky-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل سجلات القراءات...</p>
        </div>
      ) : !filteredReadings || filteredReadings.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد قراءات مسجلة مطابقة"
            description="لم يتم العثور على أي قراءات استهلاك مطابقة لمعايير البحث الحالية."
            action={
              <button 
                onClick={handleAdd}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs  transition-colors "
              >
                <Plus size={16} /> تسجيل قراءة جديدة
              </button>
            }
          />
        </div>
      ) : (
        <>
        <Table headers={['#','المشترك', 'رقم العداد',  'تاريخ القراءة', 'القراءة السابقة', 'القراءة الحالية', 'الاستهلاك', 'حالة الفوترة', 'الإجراءات']}>
          {paginatedReadings.map((reading: MeterReading, idx: number) => (
            <TableRow key={reading.id}>
              <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />

              {/* Customer */}
              <TableCell>
                <div className="flex items-center gap-2">
                  <div>
                    <div className=" font-medium text-slate-900 text-[13px]">{reading.customer_name}</div>
                    <div className="text-[10px] text-slate-500">{reading.customer_district}</div>
                  </div>
                </div>
                {/* {reading.customer_name || 'غير محدد'} */}
              </TableCell>

              {/* Meter Serial */}
              <TableCell>
                <span className="font-medium font-sans text-slate-900 text-[13px]">
                  {reading.meter_serial || 'غير محدد'}
                </span>
              </TableCell>


              {/* Date */}
              <TableCell>
                <span className="text-[13px] font-sans text-slate-900 font-medium">
                  {/* <Calendar size={13} className="text-slate-400" /> */}
                  {reading.reading_date}
                </span>
              </TableCell>

              {/* Previous Value */}
              <TableCell className="font-medium font-sans text-slate-900 text-[13px]">
                {reading.previous_value}
              </TableCell>

              {/* Reading Value */}
              <TableCell className="font-medium font-sans text-slate-900 text-[13px]">
                {reading.value}
              </TableCell>

              {/* Consumption */}
              <TableCell className="font-medium font-sans text-slate-900 text-[13px]">
                  {/* <Droplet size={13} className="text-sky-500 fill-sky-500" /> */}
                  {reading.value-reading.previous_value}م³
              </TableCell>

              {/* Status / Bill Button */}
              <TableCell>
                {reading.status === 'Billed' ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-1 text-xs font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 size={12} className="text-emerald-500" />
                    <span>تمت الفوترة</span>  
                  </span>
                ) : (
                  <button 
                    onClick={() => handleBill(reading)}
                    className="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-50 to-amber-50 text-orange-700 hover:from-orange-100 hover:to-amber-100 px-3 py-1 rounded border border-orange-200/90 text-xs font-medium transition-all "
                  >
                    <Receipt size={14} className="text-orange-600" />
                    <span>إصدار فاتورة</span>
                  </button>
                )}
              </TableCell>

              {/* Actions */}
              <TableCell className="text-center">
                <TableActionMenu
                  items={[
                    {
                      label: 'عرض التفاصيل',
                      icon: <Eye size={14} className="text-sky-600" />,
                      onClick: () => setDetailsReading(reading),
                    },
                    reading.status !== 'Billed' && {
                      label: 'إصدار فاتورة',
                      icon: <Receipt size={14} className="text-amber-600" />,
                      onClick: () => handleBill(reading),
                    },
                    reading.status !== 'Billed' && {
                      label: 'تعديل القراءة',
                      icon: <Edit3 size={14} className="text-blue-600" />,
                      onClick: () => handleEdit(reading),
                    },
                    reading.status !== 'Billed' && {
                      label: 'حذف القراءة',
                      icon: <Trash2 size={14} className="text-rose-600" />,
                      variant: 'danger',
                      onClick: () => handleDelete(reading.id),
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

      {/* Reading Details Modal */}
      <Modal
        isOpen={!!detailsReading}
        onClose={() => setDetailsReading(null)}
        title="تفاصيل قراءة العداد"
        subtitle={`سجل قراءة العداد رقم: ${detailsReading?.meter_serial || ''}`}
        icon={<Eye size={20} />}
        maxWidth="max-w-2xl"
      >
        {detailsReading && (
          <div className="space-y-5 text-right font-sans">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[13px] text-slate-900 block mb-0.5 font-bold">المشترك</span>
                <span className="text-[14px] font-medium text-slate-800">{detailsReading.customer_name || 'غير محدد'}</span>
              </div>
              <div className="text-left">
                <span className="text-[13px] text-slate-900 block mb-0.5 font-bold">رقم العداد</span>
                <span className="text-[13px] font-sans font-medium bg-white px-2 py-1 rounded border border-slate-200 text-slate-800">
                  {detailsReading.meter_serial || 'غير محدد'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 ">
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 ">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">القراءة السابقة</span>
                <span className="text-[13px] font-sans font-medium text-slate-800">{detailsReading.previous_value} م³</span>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 ">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">القراءة الحالية</span>
                <span className="text-[13px] font-sans font-medium text-slate-800">{detailsReading.value} م³</span>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 ">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">كمية الاستهلاك</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsReading.value - detailsReading.previous_value} م³</span>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 ">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">تاريخ القراءة</span>
                <span className="text-[13px] font-medium font-sans text-slate-800 flex items-center gap-1">
                  <Calendar size={13} className="text-slate-600" />
                  {detailsReading.reading_date}
                </span>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 ">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">تم التسجيل بواسطة</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsReading.reader_name || 'النظام'}</span>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 ">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">حالة الفوترة</span>
                <span className={`inline-flex items-center gap-1 text-[13px] font-medium px-2 py-0.5 rounded ${
                  detailsReading.status === 'Billed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {detailsReading.status === 'Billed' ? 'تم إصدار الفاتورة' : 'قيد الانتظار'}
                </span>
              </div>

            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <span className="text-[13px] font-bold text-slate-900 block mb-1">ملاحظات</span>
              <p className="text-[13px] font-medium text-slate-800 leading-relaxed">{detailsReading.notes || 'لا يوجد اي ملاحظات'}</p>
            </div>

            {/* {detailsReading.notes && (
            )} */}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailsReading(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Meter Reading Form Modal */}
      <MeterReadingFormModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        reading={selectedReading}
      />

      {/* Billing Price Modal */}
      <BillingPriceModal
        isOpen={isBillingModalOpen}
        onClose={() => setIsBillingModalOpen(false)}
        reading={selectedReading}
        isBulk={isBulk}
      />
    </div>
  );
}
