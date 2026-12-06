import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import {
  Plus,
  Edit3,
  Trash2,
  ClipboardCheck,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Wrench,
  Eye,
  Gauge,
  User,
  MapPin,
  Droplet
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { MeterFormModal } from '../components/forms/MeterFormModal';
import { Modal } from '../components/ui/Modal';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast, confirmDialog } from '../components/ui/Toast';
import { useDebounce } from '../hooks/useDebounce';
import type { Meter, PaginatedResponse } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Meters() {
  const [isMeterModalOpen, setIsMeterModalOpen] = useState(false);
  const [selectedMeter, setSelectedMeter] = useState<Partial<Meter> | null>(null);
  const [detailsMeter, setDetailsMeter] = useState<Meter | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive' | 'Maintenance'>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | 'normal' | 'central'>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const add = searchParams.get('add');
    const customerId = searchParams.get('customerId');

    if (add === 'true' && customerId) {
      setSelectedMeter({ customer: Number(customerId) });
      setIsMeterModalOpen(true);

      const newParams = new URLSearchParams(searchParams);
      newParams.delete('add');
      newParams.delete('customerId');
      setSearchParams(newParams);
    }
  }, [searchParams, setSearchParams]);

  const debouncedSearch = useDebounce(searchTerm, 300);

  const { data: metersData, isLoading } = useQuery<PaginatedResponse<Meter>>({
    queryKey: ['meters', { page: currentPage, search: debouncedSearch, status: statusFilter,typeFilter:typeFilter }],
    queryFn: () => api.get('meters/', {
      params: {
        page: currentPage,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        meter_type: typeFilter !== 'All' ? typeFilter : undefined,
      }
    }).then((res) => res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`meters/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meters'] });
      toast.success('تم حذف العداد بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف العداد لوجود قراءات أو فواتير مرتبطة به'));
    }
  });

  const handleEdit = (meter: Meter) => {
    setSelectedMeter(meter);
    setIsMeterModalOpen(true);
  };

  const handleDelete = async (id: number, serial: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف العداد',
      message: `هل أنت متأكد من رغبتك في حذف العداد رقم "${serial}"؟`,
      confirmText: 'نعم، حذف العداد',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleAddReading = (meterId: number) => {
    navigate(`/readings?add=true&meterId=${meterId}`);
  };

  const totalFilteredCount = metersData?.count ?? (Array.isArray(metersData) ? metersData.length : 0);
  const paginatedMeters = metersData?.results ?? (Array.isArray(metersData) ? metersData : []);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header & Metrics Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-slate-800">
              شبكة العدادات
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalFilteredCount} عداد مسجل
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            إدارة أجهزة قياس الاستهلاك، الأرقام التسلسلية، وتوزيع العدادات على المشتركين
          </p>
        </div>

        <button
          onClick={() => { setSelectedMeter(null); setIsMeterModalOpen(true); }}
          className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors "
        >
          <Plus size={16} />
          <span>تركيب عداد جديد</span>
        </button>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث بالرقم التسلسلي، الماركة، أو اسم العميل..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="bg-white   flex flex-col   gap-2">
          {/* Status filter tabs */}
          <div className="flex items-center gap-2 self-stretch md:self-auto">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Filter size={14} /> الحالة:
            </span>
            <div className="flex bg-slate-100 p-1 rounded-md">
              {(['All', 'Active', 'Inactive', 'Maintenance'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setStatusFilter(filter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${statusFilter === filter
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  {filter === 'All' ? 'الكل' : filter === 'Active' ? 'النشطة' : filter === 'Inactive' ? 'الموقوفة' : 'صيانة'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch md:self-auto">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Filter size={14} /> نوع العداد:
            </span>
            <div className="flex bg-slate-100 p-1 rounded-md">
              {(['All', 'normal', 'central'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setTypeFilter(filter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${typeFilter === filter
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  {filter === 'All' ? 'الكل' : filter === 'normal' ? 'عداد مشترك' : 'عداد مركزي'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-cyan-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل شبكة العدادات...</p>
        </div>
      ) : totalFilteredCount === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد عدادات مسجلة مطابقة"
            description="لم يتم العثور على أي عدادات مياه مطابقة لشروط البحث الحالية."
            action={
              <button
                onClick={() => { setSelectedMeter(null); setIsMeterModalOpen(true); }}
                className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors "
              >
                <Plus size={16} /> تركيب عداد جديد
              </button>
            }
          />
        </div>
      ) : (
        <>
          <Table headers={['#', 'المشترك المرتبط', 'الرقم التسلسلي', 'نوع العداد', 'الحي السكني', 'التعريفة', 'القراءة الحالية', 'الحالة التشغيلية', 'الإجراءات']}>
            {paginatedMeters.map((meter: Meter, idx: number) => (
              <TableRow key={meter.id}>
                <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />

                {/* Customer */}
                <TableCell>
                  {meter.customer_name ? (
                    <div className="font-medium text-slate-900 text-[13px]">
                      {meter.customer_name}
                    </div>
                  ) : (
                    <span className="text-[13px] text-slate-600">
                      {meter.meter_type === 'central' ? 'عداد مركزي للحي' : 'غير مرتبط بمشترك'}
                    </span>
                  )}
                </TableCell>

                {/* Serial Number */}
                <TableCell>
                  <div>
                    <span className="font-medium text-slate-900 text-[13px] font-sans">
                      {meter.serial_number}
                    </span>
                    {/* {meter.brand && <div className="text-[10px] text-slate-400 mt-0.5">{meter.brand}</div>} */}
                  </div>
                </TableCell>

                {/* Meter Type */}
                <TableCell>
                  {/* ${
                 meter.meter_type === 'central'
                   ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                   : 'bg-blue-50 text-blue-700 border-blue-200'
               } */}
                  <span className={`inline-block px-2 py-1 rounded text-[12px] font-medium border bg-blue-50 text-blue-700 border-blue-200
                `}>
                    {meter.meter_type === 'central' ? 'عداد مركزي' : 'عداد مشترك'}
                  </span>
                </TableCell>


                {/* District */}
                <TableCell >
                  <span className="inline-flex items-center gap-1 text-[12px] text-slate-900 bg-slate-50 px-1.5 py-1 rounded border border-slate-200">
                    <MapPin size={11} className="text-sky-600" />
                    {meter.district_name || meter.customer_district || '-'}
                  </span>
                  {/* {meter.district_name || meter.customer_district || '-'} */}
                </TableCell>

                {/* Tariff */}
                <TableCell className="text-xs">
                  <span className="bg-slate-100 text-slate-700 px-1.5 py-1 rounded text-[12px] font-medium border border-slate-200">
                    {meter.tariff_name || '-'}
                  </span>
                  {/* {meter.tariff_name ? (
                ) : (
                  <span className="text-slate-400 text-[12px]">-</span>
                )} */}
                </TableCell>

                {/* Current Reading */}
                <TableCell>
                  <div className=" text-[12px] inline-flex items-baseline gap-1 bg-sky-50 text-sky-800 font-medium px-1.5 py-1 rounded border border-sky-200">
                    <Droplet size={11} className="text-sky-500 fill-sky-500" />
                    <span className="font-sans">{meter.current_reading} م³</span>
                  </div>
                </TableCell>

                {/* Status */}
                <TableCell>
                  <span className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border ${meter.status === 'Active'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : meter.status === 'Inactive'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                    {meter.status === 'Active' ? (
                      <>
                        <CheckCircle2 size={12} className="text-emerald-500" />
                        <span>نشط</span>
                      </>
                    ) : meter.status === 'Inactive' ? (
                      <>
                        <XCircle size={12} className="text-rose-500" />
                        <span>موقوف</span>
                      </>
                    ) : (
                      <>
                        <Wrench size={12} className="text-amber-500" />
                        <span>صيانة</span>
                      </>
                    )}
                  </span>
                </TableCell>

                {/* Add Reading Button */}

                {/* Actions */}
                {/* <TableCell>
              </TableCell> */}
                <TableCell className="text-center">
                  <TableActionMenu
                    items={[

                      {
                        label: 'عرض تفاصيل العداد',
                        icon: <Eye size={14} className="text-sky-600" />,
                        onClick: () => setDetailsMeter(meter),
                      },
                      {
                        label: 'تسجيل قراءة دورية',
                        icon: <ClipboardCheck size={14} className="text-cyan-600" />,
                        onClick: () => handleAddReading(meter.id),
                      },
                      {
                        label: 'تعديل بيانات العداد',
                        icon: <Edit3 size={14} className="text-blue-600" />,
                        onClick: () => handleEdit(meter),
                      },
                      {
                        label: 'حذف العداد',
                        icon: <Trash2 size={14} className="text-rose-600" />,
                        variant: 'danger',
                        onClick: () => handleDelete(meter.id, meter.serial_number),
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

      {/* Meter Form Modal */}
      <MeterFormModal
        isOpen={isMeterModalOpen}
        onClose={() => setIsMeterModalOpen(false)}
        meter={selectedMeter}
      />

      {/* Meter Details Modal */}
      <Modal
        isOpen={!!detailsMeter}
        onClose={() => setDetailsMeter(null)}
        title="تفاصيل العداد"
        subtitle={`الرقم التسلسلي: ${detailsMeter?.serial_number}`}
        icon={<Gauge size={20} />}
        maxWidth="max-w-2xl"
      >
        {detailsMeter && (
          <div className="space-y-4 text-right">
            {/* Header Card */}
            <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <h4 className="text-[15px] font-bold text-slate-900">{detailsMeter.serial_number}</h4>
                <p className="inline-flex items-center gap-1 px-3 py-1 text-[12px] font-medium rounded border bg-blue-50 text-blue-700 border-blue-200">
                  {detailsMeter.meter_type === 'central' ? 'عداد مركزي' : 'عداد مشترك'}
                </p>
                {/* {detailsMeter.brand && <p className="text-[13px] text-slate-900 font-medium"> {detailsMeter.brand}</p>} */}
              </div>
              <span className={`inline-flex items-center gap-1 px-3 py-1 text-[12px] font-medium rounded border ${detailsMeter.status === 'Active'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : detailsMeter.status === 'Inactive'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                {detailsMeter.status === 'Active' ? 'نشط ويعمل' : detailsMeter.status === 'Inactive' ? 'موقوف عن العمل' : 'تحت الصيانة'}
              </span>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-sky-50/60 border border-sky-200/80 rounded-lg p-3">
                <span className="text-[13px] text-sky-700 block font-bold">القراءة الحالية </span>
                <span className="text-[13px] font-medium  text-sky-700">{detailsMeter.current_reading} م³</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900 block font-bold">التعريفة المطبقة</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsMeter.tariff_name || 'التعريفة الافتراضية'}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900 block font-bold">تاريخ التركيب</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsMeter.installation_date || '-'}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900 block font-bold">موديل العداد</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsMeter.brand || '-'}</span>
              </div>
            </div>

            {/* Relations Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
                <h5 className="font-bold text-[15px] text-slate-900 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                  <User size={14} className="text-slate-500" />
                  بيانات المشترك
                </h5>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900 ">اسم المشترك:</span>
                  <span className="font-medium text-[13px] text-slate-800">{detailsMeter.customer_name || 'غير مرتبط بمشترك'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900 ">رقم الهاتف:</span>
                  <span className="font-sans font-medium text-[13px] text-slate-800">{detailsMeter.customer_phone || '-'}</span>
                </div>
              </div>

              <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
                <h5 className="font-bold text-[15px] text-slate-900 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                  <MapPin size={14} className="text-slate-500" />
                  الموقع والحي
                </h5>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">المنطقة:</span>
                  <span className="font-medium text-[13px] text-slate-800">{detailsMeter.region_name || 'غير محدد'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">الحي السكني:</span>
                  <span className="font-medium text-[13px] text-slate-800">{detailsMeter.district_name || 'غير محدد'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13px] text-slate-900">العنوان:</span>
                  <span className="font-medium text-[13px] text-slate-800">{detailsMeter.address_name || 'غير محدد'}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
