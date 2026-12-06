import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  Map, 
  Filter, 
  Users, 
  ArrowRight,
  Droplets,
  Eye
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { DistrictFormModal } from '../components/forms/DistrictFormModal';
import { Modal } from '../components/ui/Modal';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast, confirmDialog } from '../components/ui/Toast';
import type { District, Region } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Districts() {
  const [isDistrictModalOpen, setIsDistrictModalOpen] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState<District | null>(null);
  const [detailsDistrict, setDetailsDistrict] = useState<District | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRegionFilter, setSelectedRegionFilter] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    const regionId = searchParams.get('regionId');
    if (regionId) {
      setSelectedRegionFilter(regionId);
    }
  }, [searchParams]);

  const { data: regions } = useQuery<Region[]>({
    queryKey: ['regions'],
    queryFn: () => api.get('customers/regions/').then((res) => res.data.results || res.data),
  });

  const { data: districts, isLoading } = useQuery<District[]>({
    queryKey: ['districts'],
    queryFn: () => api.get('customers/districts/').then((res) => res.data.results || res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`customers/districts/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['districts'] });
      queryClient.invalidateQueries({ queryKey: ['regions'] });
      toast.success('تم حذف الحي بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف الحي لارتباطه بمشتركين أو عدادات'));
    }
  });

  const handleEdit = (district: District) => {
    setSelectedDistrict(district);
    setIsDistrictModalOpen(true);
  };

  const handleDelete = async (id: number, name: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف الحي',
      message: `هل أنت متأكد من رغبتك في حذف الحي "${name}"؟`,
      confirmText: 'نعم، حذف الحي',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleAdd = () => {
    setSelectedDistrict(null);
    setIsDistrictModalOpen(true);
  };

  const handleRegionFilterChange = (val: string) => {
    setSelectedRegionFilter(val);
    const newParams = new URLSearchParams(searchParams);
    if (val === 'All') {
      newParams.delete('regionId');
    } else {
      newParams.set('regionId', val);
    }
    setSearchParams(newParams);
  };

  const filteredDistricts = districts?.filter((district: District) => {
    const matchesSearch = 
      district.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      district.region_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      district.collector_name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRegion = 
      selectedRegionFilter === 'All' ? true : district.region?.toString() === selectedRegionFilter;

    return matchesSearch && matchesRegion;
  });

  const totalFilteredCount = filteredDistricts?.length || 0;
  const paginatedDistricts = filteredDistricts?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];

  const totalCount = districts?.length || 0;

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-800">
              إدارة الأحياء السكنية
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalCount} حي سكني
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            تسجيل الأحياء والمربعات السكنية وتوزيعها على المناطق الإدارية المعتمدة
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => navigate('/regions')}
            className="inline-flex items-center justify-center gap-2 border border-blue-400 bg-white hover:bg-blue-50 text-blue-600 font-medium text-xs px-3.5 py-2 rounded-md transition-colors "
          >
            <ArrowRight size={14} />
            <span>عرض المناطق الإدارية</span>
          </button>

          <button 
            onClick={handleAdd}
            className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
          >
            <Plus size={16} />
            <span>إضافة حي جديد</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث باسم الحي أو اسم المنطقة او المحصل..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Region filter dropdown */}
        <div className="flex items-center gap-2 self-stretch md:self-auto">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 shrink-0">
            <Filter size={12} /> تصفية حسب المنطقة:
          </span>
          <select
            value={selectedRegionFilter}
            onChange={(e) => handleRegionFilterChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
          >
            <option value="All">جميع المناطق ({totalCount})</option>
            {regions?.map((r: Region) => (
              <option key={r.id} value={r.id.toString()}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>


      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-sky-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل سجلات الأحياء...</p>
        </div>
      ) : !filteredDistricts || filteredDistricts.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد أحياء سكنية مطابقة"
            description="لم يتم العثور على أي أحياء سكنية مسجلة مطابقة للبحث أو المنطقة المحددة."
            action={
              <button 
                onClick={handleAdd}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
              >
                <Plus size={14} /> إضافة حي جديد
              </button>
            }
          />
        </div>
      ) : (
        <>
        <Table headers={['#', 'الحي السكني', 'المنطقة', 'المحصل المسؤول', 'المشتركين', 'العدادات', 'الإجراءات']}>
          {paginatedDistricts.map((district: District, idx: number) => (
            <TableRow key={district.id}>
              <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
              
              {/* Districts Name */}
              <TableCell>
                <div className="flex items-center gap-2">
                  {/* <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-700 flex items-center justify-center border border-cyan-100 shrink-0">
                    <MapPin size={16} />
                  </div> */}
                  <div>
                    <div className="font-medium text-slate-900 text-[13px]">{district.name}</div>
                    {/* {district.note && <div className="text-[10px] text-slate-400 font-normal">{district.note}</div>} */}
                  </div>
                </div>
              </TableCell>

              {/* Region Name */}
              <TableCell>
                <div className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded bg-slate-50 text-slate-900 border border-slate-200">
                  <Map size={12} className="text-slate-600" />
                  <span>{district.region_name || 'غير محدد'}</span>
                </div>
              </TableCell>

              {/* Collector Name */}
              <TableCell>
                <span className="font-medium text-slate-900 text-[13px]"> {district.collector_name || ''} </span>
              </TableCell>

              {/* Customer Count */}
              <TableCell>
                <div className="inline-flex  gap-1 px-1.5 py-1 text-[12px] font-medium rounded bg-slate-50 text-slate-900 border border-slate-200">
                  <Users size={12} className="text-slate-600" />
                  <span className="font-sans">{district.customers_count ?? 0} مشترك</span>
                </div>
              </TableCell>

              {/* Meter Count */}
              <TableCell>
                <div className="inline-flex items-center gap-1 px-1.5 py-1 text-[12px] font-medium rounded bg-sky-50 text-sky-700 border border-sky-200">
                  <Droplets size={12} className="text-sky-600" />
                  <span className="font-sans">{district.meters_count ?? 0} عداد</span>
                </div>
              </TableCell>

              <TableCell className="text-center">
                <TableActionMenu
                  items={[
                    {
                      label: 'عرض تفاصيل الحي',
                      icon: <Eye size={14} className="text-sky-600" />,
                      onClick: () => setDetailsDistrict(district),
                    },
                    {
                      label: 'تعديل بيانات الحي',
                      icon: <Edit3 size={14} className="text-blue-600" />,
                      onClick: () => handleEdit(district),
                    },
                    {
                      label: 'حذف الحي',
                      icon: <Trash2 size={14} className="text-rose-600" />,
                      variant: 'danger',
                      onClick: () => handleDelete(district.id, district.name),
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

      {/* District Details Modal */}
      <Modal
        isOpen={!!detailsDistrict}
        onClose={() => setDetailsDistrict(null)}
        title="تفاصيل الحي"
        subtitle={detailsDistrict?.name || ''}
        icon={<Eye size={20} />}
        maxWidth="max-w-xl"
      >
        {detailsDistrict && (
          <div className="space-y-5 text-right font-sans">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[13px] text-slate-900 font-bold block mb-0.5">اسم الحي</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsDistrict.name}</span>
              </div>
              <div className="text-left">
                <span className="text-[13px] text-slate-900 font-bold block mb-0.5">المنطقة التابع لها</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-1 text-[12px] font-medium rounded bg-sky-50 text-sky-800 border border-sky-200">
                  <Map size={12} className="text-sky-600" />
                  {detailsDistrict.region_name || 'غير محدد'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">المحصل المسؤول</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsDistrict.collector_name || 'غير معين'}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">عدد المشتركين في الحي</span>
                <span className="text-[13px] font-medium text-slate-800 flex items-center gap-1.5">
                  <Users size={13} className="text-slate-800 font-sans" />
                  {detailsDistrict.customers_count ?? 0} مشترك
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">عدد العدادات المركبة</span>
                <span className="text-[13px] font-medium text-slate-800 flex items-center gap-1.5">
                  <Droplets size={13} className="text-sky-600" /> {detailsDistrict.meters_count ?? 0} عداد
                </span>
              </div>
            </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">ملاحظات عن الحي</span>
                <p className="text-[13px] text-slate-700 leading-relaxed">{detailsDistrict.note || ' لا توجد اي ملاحظة'}</p>
              </div>

            {/* {detailsDistrict.notes && (
            )} */}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailsDistrict(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* District Modal */}
      <DistrictFormModal
        isOpen={isDistrictModalOpen}
        onClose={() => setIsDistrictModalOpen(false)}
        district={selectedDistrict}
        defaultRegionId={selectedRegionFilter !== 'All' ? selectedRegionFilter : undefined}
      />
    </div>
  );
}
