import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  Filter, 
  Wrench, 
  CheckCircle2, 
  Clock, 
  XCircle,
  Layers,
  // Calendar,
  Eye,
  FileText
} from 'lucide-react';
import { ServiceModelFormModal } from '../components/forms/ServiceModelFormModal';
import { ServiceRequestFormModal } from '../components/forms/ServiceRequestFormModal';
import { Modal } from '../components/ui/Modal';
import { toast, confirmDialog } from '../components/ui/Toast';
import type { ServiceItem, ServiceModel } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Services() {
  const [activeTab, setActiveTab] = useState<'requests' | 'models'>('requests');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Completed' | 'Cancelled'>('All');
  const [modelStatusFilter, setModelStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [currentPage, setCurrentPage] = useState(1);

  // Modals state
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ServiceItem | null>(null);
  const [detailsRequest, setDetailsRequest] = useState<ServiceItem | null>(null);

  const [isModelModalOpen, setIsModelModalOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState<ServiceModel | null>(null);
  const [detailsModel, setDetailsModel] = useState<ServiceModel | null>(null);

  const queryClient = useQueryClient();

  // Queries
  const { data: serviceRequests, isLoading: isRequestsLoading } = useQuery<ServiceItem[]>({
    queryKey: ['services-list'],
    queryFn: () => api.get('billing/services/').then(res => res.data.results || res.data),
  });

  const { data: serviceModels, isLoading: isModelsLoading } = useQuery<ServiceModel[]>({
    queryKey: ['service-models'],
    queryFn: () => api.get('billing/service-models/').then(res => res.data.results || res.data),
  });

  // Delete Mutations
  const deleteRequestMutation = useMutation({
    mutationFn: (id: number) => api.delete(`billing/services/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services-list'] });
      toast.success('تم حذف طلب الخدمة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف طلب الخدمة'));
    }
  });

  const deleteModelMutation = useMutation({
    mutationFn: (id: number) => api.delete(`billing/service-models/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-models'] });
      toast.success('تم حذف نموذج الخدمة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف نموذج الخدمة لوجود طلبات معتمدة عليه'));
    }
  });

  const handleDeleteRequest = async (id: number) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف طلب الخدمة',
      message: 'هل أنت متأكد من رغبتك في حذف طلب الخدمة هذا نهائياً؟',
      confirmText: 'نعم، حذف الطلب',
      type: 'danger'
    });
    if (ok) {
      deleteRequestMutation.mutate(id);
    }
  };

  const handleDeleteModel = async (id: number, name: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف نموذج الخدمة',
      message: `هل أنت متأكد من حذف نموذج خدمة "${name}"؟ قد يؤثر ذلك على الطلبات السابقة المرتبطة به.`,
      confirmText: 'نعم، حذف النموذج',
      type: 'danger'
    });
    if (ok) {
      deleteModelMutation.mutate(id);
    }
  };

  // Filter requests
  const filteredRequests = serviceRequests?.filter((req: ServiceItem) => {
    const matchesSearch = 
      req.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.service_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.note?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'All' ? true : req.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalFilteredCount = filteredRequests?.length || 0;
  const paginatedRequests = filteredRequests?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];
  
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return { label: 'مكتمل', color: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 };
      case 'Pending':
        return { label: 'قيد التنفيذ', color: 'bg-amber-50 text-amber-700 border-amber-200', icon: Clock };
      case 'Cancelled':
        return { label: 'ملغي', color: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle };
      default:
        return { label: status, color: 'bg-slate-100 text-slate-700 border-slate-200', icon: Clock };
    }
  };
          
  // Filter Models
  const filteredModels = serviceModels?.filter((sm: ServiceModel) => {
    const matchesSearch = 
      sm.name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = modelStatusFilter === 'All' ? true : sm.status === modelStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalsmFilteredCount = filteredModels?.length || 0;
  const paginatedModels = filteredModels?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-800">
              إدارة الخدمات الإضافية
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {activeTab === 'requests' ? (
                  <> {serviceRequests?.length || 0 } طلب مسجل </>
                ):(
                  <> {serviceModels?.length || 0 } نموذج طلب   </>
                )
              } 
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            متابعة طلبات الصيانة والفحص والتركيب للمشتركين وإدارة دليل نماذج وأسعار الخدمات
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'requests' ? (
            <button 
              onClick={() => { setSelectedRequest(null); setIsRequestModalOpen(true); }}
              className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
            >
              <Plus size={16} />
              <span>تسجيل طلب خدمة جديد</span>
            </button>
          ) : (
            <button 
              onClick={() => { setSelectedModel(null); setIsModelModalOpen(true); }}
              className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
            >
              <Plus size={16} />
              <span>إضافة نموذج خدمة جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => { setActiveTab('requests'); setCurrentPage(1); }}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'requests'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Wrench size={15} />
          <span>طلبات خدمات المشتركين ({serviceRequests?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('models')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'models'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Layers size={15} />
          <span>دليل نماذج وأسعار الخدمات ({serviceModels?.length || 0})</span>
        </button>
      </div>

      {/* TAB 1: SERVICE REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="بحث باسم المشترك، نوع الخدمة، أو الملاحظات..."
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
                  { key: 'Pending', label: 'قيد التنفيذ' },
                  { key: 'Completed', label: 'المكتملة' },
                  { key: 'Cancelled', label: 'الملغاة' },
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
          {isRequestsLoading ? (
            <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
              <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-sky-500 border-t-transparent" />
              <p className="text-xs text-slate-500 mt-2">جاري تحميل طلبات الخدمات...</p>
            </div>
          ) : !filteredRequests || filteredRequests.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              <TableEmptyState
                title="لا توجد طلبات خدمات مطابقة"
                description="لم يتم العثور على أي طلب خدمة يطابق معايير البحث المحددة."
                action={
                  <button 
                    onClick={() => { setSelectedRequest(null); setIsRequestModalOpen(true); }}
                    className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
                  >
                    <Plus size={14} /> تسجيل طلب خدمة جديد
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <Table headers={['#', 'المشترك', 'الخدمة المطلوبة', 'سعر الخدمة', 'تاريخ الطلب', 'الحالة', 'الإجراءات']}>
                {paginatedRequests.map((req: ServiceItem, idx: number) => {
                  const statusInfo = getStatusBadge(req.status);
                  const Icon = statusInfo.icon;
                  return (
                    <TableRow key={req.id}>
                      <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
                      
                      {/* Customer */}
                      <TableCell>
                        <div className="font-medium text-slate-900 text-[13px]">
                          {req.customer_name}
                        </div>
                        {/* <div className="text-[10px] text-slate-400">طلب #{req.id}</div> */}
                      </TableCell>

                      {/* Service Model */}
                      <TableCell>
                        <div className=" text-[13px] font-medium text-slate-900">
                          {/* <Wrench size={13} className="text-blue-600" /> */}
                          <span>{req.service_name}</span>
                        </div>
                      </TableCell>

                      {/* Price */}
                      <TableCell>
                        <span className="font-sans font-medium text-slate-900 text-[13px]">
                          {req.service_price} <span className="text-[11px] text-slate-700">ريال</span>
                        </span>
                      </TableCell>

                      {/* Date */}
                      <TableCell>
                        <span className=" text-[13px] text-slate-900 font-sans font-medium">
                          {/* <Calendar size={12} className="text-slate-400" /> */}
                          {req.date_requested}
                        </span>
                      </TableCell>

                      {/* Status */}
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium rounded border ${statusInfo.color}`}>
                          <Icon size={12} />
                          <span>{statusInfo.label}</span>
                        </span>
                      </TableCell>

                      {/* Note */}
                      {/* <TableCell className="text-xs text-slate-500 max-w-xs truncate">
                        {req.note || '-'}
                      </TableCell> */}

                      {/* Actions */}
                      <TableCell className="text-center">
                        <TableActionMenu
                          items={[
                            {
                              label: 'عرض تفاصيل الطلب',
                              icon: <Eye size={14} className="text-sky-600" />,
                              onClick: () => setDetailsRequest(req),
                            },
                            {
                              label: 'تعديل طلب الخدمة',
                              icon: <Edit3 size={14} className="text-blue-600" />,
                              onClick: () => { setSelectedRequest(req); setIsRequestModalOpen(true); },
                            },
                            {
                              label: 'حذف الطلب',
                              icon: <Trash2 size={14} className="text-rose-600" />,
                              variant: 'danger',
                              onClick: () => handleDeleteRequest(req.id),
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

      {/* TAB 2: SERVICE MODELS */}
      {activeTab === 'models' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="بحث باسم نموذج الخدمة..."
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
                  { key: 'Active', label: 'نشطة' },
                  { key: 'Inactive', label: 'موقوفة' },
                ] as const).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => { setModelStatusFilter(tab.key); setCurrentPage(1); }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                      modelStatusFilter === tab.key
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
          {isModelsLoading ? (
            <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
              <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-sky-500 border-t-transparent" />
              <p className="text-xs text-slate-500 mt-2">جاري تحميل طلبات الخدمات...</p>
            </div>
          ) : !filteredModels || filteredModels.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              <TableEmptyState
                title="لا توجد نماذج خدمات مطابقة"
                description="لم يتم العثور على أي نموذج خدمة يطابق معايير البحث المحددة."
                action={
                  <button 
                    onClick={() => { setSelectedModel(null); setIsModelModalOpen(true); }}
                    className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
                  >
                    <Plus size={14} />إضافة نموذج خدمة جديد
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <Table headers={['#', 'اسم نموذج الخدمة', 'سعر الخدمة', 'الحالة', 'الإجراءات']}>
                {paginatedModels.map((sm: ServiceModel, idx: number) => {
                  // const statusInfo = getStatusBadge(sm.status);
                  // const Icon = statusInfo.icon;
                  return (
                    <TableRow key={sm.id}>
                      <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
                      
                      {/* Customer */}
                      <TableCell>
                        <div className="font-medium text-slate-900 text-[13px]">
                          {sm.name}
                        </div>
                        {/* <div className="text-[10px] text-slate-400">طلب #{req.id}</div> */}
                      </TableCell>

                      {/* Price */}
                      <TableCell>
                        <span className="font-sans font-medium text-slate-900 text-[13px]">
                          {sm.service_price} <span className="text-[11px] text-slate-700">ريال</span>
                        </span>
                      </TableCell>

                      {/* Status */}
                      <TableCell>
                        <span className={`inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded border ${
                          sm.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {sm.status === 'Active' ? (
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

                      {/* Note */}
                      {/* <TableCell className="text-xs text-slate-500 max-w-xs truncate">
                        {req.note || '-'}
                      </TableCell> */}

                      {/* Actions */}
                      <TableCell className="text-center">
                        <TableActionMenu
                          items={[
                            {
                              label: 'عرض تفاصيل الطلب',
                              icon: <Eye size={14} className="text-sky-600" />,
                              onClick: () => setDetailsModel(sm),
                            },
                            {
                              label: 'تعديل طلب الخدمة',
                              icon: <Edit3 size={14} className="text-blue-600" />,
                              onClick: () => { setSelectedModel(sm); setIsModelModalOpen(true); },
                            },
                            {
                              label: 'حذف الطلب',
                              icon: <Trash2 size={14} className="text-rose-600" />,
                              variant: 'danger',
                              onClick: () => handleDeleteModel(sm.id, sm.name),
                            },
                          ]}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Table>

              {totalsmFilteredCount > PAGE_SIZE && (
                <TablePagination
                  currentPage={currentPage}
                  totalItems={totalsmFilteredCount}
                  pageSize={PAGE_SIZE}
                  onPageChange={setCurrentPage}
                />
              )}
            </>
          )}
        </div>
      )}
   


      {/* Modals */}
      <ServiceRequestFormModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        service={selectedRequest}
      />

      <ServiceModelFormModal
        isOpen={isModelModalOpen}
        onClose={() => setIsModelModalOpen(false)}
        serviceModel={selectedModel}
      />

      {/* Service Request Details Modal */}
      {detailsRequest && (
        <Modal
        isOpen={!!detailsRequest}
        onClose={() => setDetailsRequest(null)}
        title={`تفاصيل طلب الخدمة #${detailsRequest.id}`}
        subtitle={`طلب خدمة المشترك: ${detailsRequest.customer_name || 'غير محدد'}`}
        icon={<Wrench size={20} className="text-blue-600" />}
        maxWidth="max-w-xl"
        >
          <div className="space-y-4 text-right">
            <div className="grid grid-cols-2 gap-20 bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[13px] text-slate-900 block mb-0.5 font-bold">المشترك</span>
                <span className="text-[15px] font-medium text-slate-800">{detailsRequest.customer_name || 'غير محدد'}</span>
              </div>
              <div>
                <span className="text-[13px] font-bold text-slate-900 mb-0.5 block">نوع الخدمة</span>
                <span className="text-[13px] font-sans font-medium bg-white px-2 py-1 rounded border border-slate-200 text-slate-800">
                <span className="text-[13px] font-medium text-slate-800">{detailsRequest.service_name}</span>
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {/* <div>
                <span className="text-[13px] font-bold text-slate-900 block">المشترك</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsRequest.customer_name || 'غير محدد'}</span>
              </div>
              <div>
                <span className="text-[13px] font-bold text-slate-900 mb-0.5 block">نوع الخدمة</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsRequest.service_name}</span>
              </div> */}
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">سعر الخدمة</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsRequest.service_price} ريال</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">تاريخ الطلب</span>
                <span className="text-[13px] font-sans font-blod text-slate-800">{detailsRequest.date_requested}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block">حالة الطلب</span>
                <span className="text-[13px] font-medium">{getStatusBadge(detailsRequest.status).label}</span>
              </div>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-[13px] font-bold text-slate-900 block mb-1">ملاحظات الطلب</span>
              <p className="text-[13px] text-slate-800 font-medium ">{detailsRequest.note || 'لا يوجد ملاحظات'}</p>
            </div>

            {/* {detailsRequest.note && (
            )} */}

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailsRequest(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Service Model Details Modal */}
      {detailsModel && (
        <Modal
          isOpen={!!detailsModel}
          onClose={() => setDetailsModel(null)}
          title={`تفاصيل نموذج الخدمة: ${detailsModel.name}`}
          subtitle="معلومات الخدمة وسعرها وشروط تنفيذها"
          icon={<FileText size={20} className="text-blue-600" />}
          maxWidth="max-w-xl"
        >
          <div className="space-y-4 text-right">
            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <span className="text-[13px] font-bold text-slate-900 block">اسم الخدمة</span>
                <span className="text-[13px] font-medium text-slate-800">{detailsModel.name}</span>
              </div>
              <div>
                <span className="text-[13px] font-bold text-slate-900 block">السعر المعتمد</span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsModel.service_price} ريال</span>
              </div>
              <div>
                <span className="text-[13px] font-bold text-slate-900 block">حالة الخدمة</span>
                <span className={` px-3 py-1 text-xs font-medium rounded border ${
                  detailsModel.status === 'Active'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}>
                  {detailsModel.status === 'Active' ? ' متاحة ونشطة' : ' موقوفة'}
                </span>
                {/* <span className="text-[13px] font-medium text-slate-800">
                  {detailsModel.status === 'Active' ? 'متاحة ونشطة' : 'موقوفة'}
                </span> */}
              </div>
            </div>

            {detailsModel.template && (
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">الشروط والنموذج</span>
                <p className="text-[13px] text-slate-800 font-medium leading-relaxed">{detailsModel.template}</p>
              </div>
            )}

            {detailsModel.note && (
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">ملاحظات إضافية</span>
                <p className="text-[13px] text-slate-800 font-medium leading-relaxed">{detailsModel.note}</p>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailsModel(null)}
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
