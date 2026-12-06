import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  Map, 
  MapPin, 
  ArrowLeft,
  Layers,
  Eye
} from 'lucide-react';
import { useState } from 'react';
import { RegionFormModal } from '../components/forms/RegionFormModal';
import { DistrictFormModal } from '../components/forms/DistrictFormModal';
import { Modal } from '../components/ui/Modal';
import { useNavigate } from 'react-router-dom';
import { toast, confirmDialog } from '../components/ui/Toast';
import type { Region } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Regions() {
  const [isRegionModalOpen, setIsRegionModalOpen] = useState(false);
  const [isDistrictModalOpen, setIsDistrictModalOpen] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);
  const [detailsRegion, setDetailsRegion] = useState<Region | null>(null);
  const [targetRegionIdForDistrict, setTargetRegionIdForDistrict] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: regions, isLoading } = useQuery<Region[]>({
    queryKey: ['regions'],
    queryFn: () => api.get('customers/regions/').then((res) => res.data.results || res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`customers/regions/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regions'] });
      toast.success('تم حذف المنطقة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف المنطقة لوجود أحياء تابعة لها'));
    }
  });

  const handleEdit = (region: Region) => {
    setSelectedRegion(region);
    setIsRegionModalOpen(true);
  };

  const handleDelete = async (id: number, name: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف المنطقة',
      message: `هل أنت متأكد من رغبتك في حذف المنطقة "${name}"؟ قد يؤدي ذلك لحذف أو فصل الأحياء التابعة لها.`,
      confirmText: 'نعم، حذف المنطقة',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const handleAddRegion = () => {
    setSelectedRegion(null);
    setIsRegionModalOpen(true);
  };

  const handleAddDistrictToRegion = (regionId: number) => {
    setTargetRegionIdForDistrict(regionId);
    setSelectedRegion(null);
    setIsDistrictModalOpen(true);
  };

  const handleViewDistricts = (regionId: number) => {
    navigate(`/districts?regionId=${regionId}`);
  };

  const filteredRegions = regions?.filter((region: Region) =>
    region.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalFilteredCount = filteredRegions?.length || 0;
  const paginatedRegions = filteredRegions?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];

  const totalCount = regions?.length || 0;

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-800">
              إدارة المناطق الإدارية
            </h1>
            <span className="text-[11px] font-medium px-1 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalCount} منطقة
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            تعريف المناطق الجغرافية الرئيسية لشبكة توزيع المياه والتي تنضوي تحتها الأحياء السكنية
          </p>
        </div>

        <button 
          onClick={handleAddRegion}
          className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
        >
          <Plus size={16} />
          <span>إضافة منطقة جديدة</span>
        </button>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث باسم المنطقة..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <button 
          onClick={() => navigate('/districts')}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 px-3 py-1.5 rounded-lg border border-sky-200 transition-colors self-stretch sm:self-auto justify-center"
        >
          <MapPin size={13} />
          <span>الانتقال لإدارة الأحياء السكنية</span>
          <ArrowLeft size={12} />
        </button>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-sky-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل سجلات المناطق...</p>
        </div>
      ) : !filteredRegions || filteredRegions.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد مناطق إدارية مسجلة"
            description="قم بإضافة المنطقة الأولى لتتمكن من ربط الأحياء والمشتركين بها."
            action={
              <button 
                onClick={handleAddRegion}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
              >
                <Plus size={14} /> إضافة منطقة جديدة
              </button>
            }
          />
        </div>
      ) : (
        <>
        <Table headers={['#', 'المنطقة الإدارية', 'عدد الأحياء التابعة', 'إدارة الأحياء التابعة', 'الإجراءات']}>
          {paginatedRegions.map((region: Region, idx: number) => (
            <TableRow key={region.id}>
              <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
              {/* Region Name */}
              <TableCell>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                    <Map size={16} />
                  </div>
                  <div>
                    <div className="font-medium text-slate-900 text-[13px]">{region.name}</div>
                    <div className="text-[10px] text-slate-400"> المنطقة #{region.id}</div>
                  </div>
                </div>
              </TableCell>

              {/* Districts Count */}
              <TableCell>
                <div className="inline-flex items-center gap-1 px-2 py-1 text-[12px]  font-medium rounded bg-slate-50 text-slate-900 border border-slate-200">
                  <Layers size={12} className="text-sky-600" />
                  <span className="font-sans">{region.districts_count ?? 0} أحياء</span>
                </div>
              </TableCell>

              {/* Quick District Actions */}
              <TableCell>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleViewDistricts(region.id)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-900 bg-slate-50 hover:bg-slate-100 px-2 py-1 rounded border border-slate-200 transition-colors"
                    title="استعراض وتصفية أحياء هذه المنطقة"
                  >
                    <MapPin size={12} className="text-sky-600" />
                    <span>عرض الأحياء</span>
                  </button>

                  <button
                    onClick={() => handleAddDistrictToRegion(region.id)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 px-2 py-1 rounded border border-sky-200 transition-colors"
                    title="إضافة حي جديد يتبع لهذه المنطقة مباشرة"
                  >
                    <Plus size={12} className="text-sky-600" />
                    <span> إضافة حي</span>
                  </button>
                </div>
              </TableCell>

              <TableCell className="text-center">
                <TableActionMenu
                  items={[
                    {
                      label: 'عرض تفاصيل المنطقة',
                      icon: <Eye size={14} className="text-sky-600" />,
                      onClick: () => setDetailsRegion(region),
                    },
                    {
                      label: 'استعراض أحياء المنطقة',
                      icon: <MapPin size={14} className="text-sky-600" />,
                      onClick: () => handleViewDistricts(region.id),
                    },
                    {
                      label: 'إضافة حي تابع للمنطقة',
                      icon: <Plus size={14} className="text-emerald-600" />,
                      onClick: () => handleAddDistrictToRegion(region.id),
                    },
                    {
                      label: 'تعديل المنطقة',
                      icon: <Edit3 size={14} className="text-blue-600" />,
                      onClick: () => handleEdit(region),
                    },
                    {
                      label: 'حذف المنطقة',
                      icon: <Trash2 size={14} className="text-rose-600" />,
                      variant: 'danger',
                      onClick: () => handleDelete(region.id, region.name),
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

      {/* Region Details Modal */}
      <Modal
        isOpen={!!detailsRegion}
        onClose={() => setDetailsRegion(null)}
        title="تفاصيل المنطقة الإدارية"
        subtitle={detailsRegion?.name || '' }
        icon={<Eye size={20} />}
        maxWidth="max-w-xl"
      >
        {detailsRegion && (
          <div className="space-y-5 text-right font-sans">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[13px] font-bold block mb-0.5 text-slate-900">اسم المنطقة</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsRegion.name}</span>
              </div>
              <div className="text-left">
                <span className="text-[13px] font-bold block mb-0.5 text-slate-900">عدد الأحياء التابعة</span>
                <span className="font-sans inline-flex items-center gap-1 px-2 py-1 text-[12px]  font-medium rounded bg-slate-50 text-slate-800 border border-slate-200">
                  <Layers size={12} className="text-sky-600" /> {detailsRegion.districts_count ?? 0} احياء
                </span>
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 items-center justify-between">
              <span className="text-[13px] font-bold text-slate-900">ملاحظات عن المنطقة</span>
              <p className="text-[13px] text-slate-800 ">{detailsRegion.note || 'لا يوجد اي ملاحظات'}</p>
            </div>

            {/* {detailsRegion.notes && (
            )} */}

            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const regId = detailsRegion.id;
                  setDetailsRegion(null);
                  handleViewDistricts(regId);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg border border-sky-200 transition-colors"
              >
                <span>عرض الأحياء التابعة للمنطقة</span>
                <ArrowLeft size={13} />
              </button>

              <button
                type="button"
                onClick={() => setDetailsRegion(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Region Modal */}
      <RegionFormModal
        isOpen={isRegionModalOpen}
        onClose={() => setIsRegionModalOpen(false)}
        region={selectedRegion}
      />

      {/* District Modal */}
      <DistrictFormModal
        isOpen={isDistrictModalOpen}
        onClose={() => setIsDistrictModalOpen(false)}
        defaultRegionId={targetRegionIdForDistrict}
      />
    </div>
  );
}
