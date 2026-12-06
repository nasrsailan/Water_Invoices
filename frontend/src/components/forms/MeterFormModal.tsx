import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { Gauge, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { Meter, Customer, Tariff, Region, District, MeterStatus,MeterType } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface MeterFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  meter?: Partial<Meter> | null;
}

interface MeterFormData {
  brand?: string;
  installation_date?: string;
  customer?: number | null;
  current_reading: number;
  region?: string | number;
  district?: number | null;
  address?: string;
  tariff?: number | null;
  status: MeterStatus;
  meter_type:MeterType;
}

export function MeterFormModal({ isOpen, onClose, meter }: MeterFormModalProps) {
  const { register, handleSubmit, reset, setValue, watch } = useForm<MeterFormData>();
  const queryClient = useQueryClient();
  const selectedRegion = watch('region');

  useEffect(() => {
    if (meter) {
      setValue('brand', meter.brand);
      setValue('installation_date', meter.installation_date ? meter.installation_date : new Date().toISOString().split('T')[0]);
      setValue('customer', meter.customer ?? undefined);
      setValue('current_reading', meter.current_reading ?? 0);
      setValue('district', meter.district ?? undefined);
      setValue('address', meter.address);
      setValue('tariff', meter.tariff ?? undefined);
      setValue('status', meter.status || 'Active');
      setValue('meter_type', meter.meter_type);
    } else {
      reset({
        status: 'Active',
        installation_date: new Date().toISOString().split('T')[0],
        customer: null,
        brand: null,
        current_reading: null,
        region:  null,
        district:  null,
        address: null,
        tariff:  null,
        meter_type:null,
      });
    }
  }, [meter, setValue, reset, isOpen]);

  const { data: customers } = useQuery<Customer[]>({
    queryKey: ['customers-list'],
    queryFn: () => api.get('customers/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const { data: tariffs } = useQuery<Tariff[]>({
    queryKey: ['tariffs'],
    queryFn: () => api.get('billing/tariffs/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const { data: regions } = useQuery<Region[]>({
    queryKey: ['regions'],
    queryFn: () => api.get('customers/regions/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const { data: districts } = useQuery<District[]>({
    queryKey: ['districts'],
    queryFn: () => api.get('customers/districts/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const availableDistricts = selectedRegion
    ? districts?.filter((d: District) => d.region?.toString() === selectedRegion.toString())
    : districts;

  const mutation = useMutation({
    mutationFn: (data: MeterFormData) => {
      if (meter && meter.id) {
        return api.put(`meters/${meter.id}/`, data);
      }
      return api.post('meters/', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meters'] });
      toast.success(meter && meter.id ? 'تم تعديل بيانات العداد بنجاح' : 'تم إضافة العداد الجديد بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ بيانات العداد'));
    }
  });

  const onSubmit = (data: MeterFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title={meter?.id ? 'تعديل بيانات العداد' : 'تركيب وربط عداد جديد'}
      subtitle={meter?.id ? `تحديث بيانات العداد رقم #${meter.serial_number || meter.id}` : 'إدخال مواصفات العداد وربطه بالمشترك والقراءة الابتدائية'}
      icon={<Gauge size={20} />}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">

        {/* Meter Type */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">نوع العداد</label>
          <select 
            {...register('meter_type')} 
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all"
          >
            <option value="normal">عداد مشترك </option>
            <option value="central">عداد مركزي</option>
          </select>
        </div>
        
        {/* Customer Select */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            المشترك المرتبط <span className="text-rose-500">*</span>
          </label>
          <select 
            // required 
            {...register('customer')} 
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all"
          >
            <option value="">اختر المشترك لربط العداد به...</option>
            {customers?.map((customer: Customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name} ({customer.civil_id || `ID: ${customer.id}`})
              </option>
            ))}
          </select>
        </div>

        {/* Brand & Instlation date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              الماركة / الطراز التجاري
            </label>
            <input 
              {...register('brand')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              تاريخ التركيب والتشغيل <span className="text-rose-500">*</span>
            </label>
            <input 
              type="date" 
              {...register('installation_date')} 
              className="w-full px-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all" 
            />
          </div>
        </div>
 
        {/* tariff Select */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            التعريفة المرتبطة <span className="text-rose-500">*</span>
          </label>
          <select 
            required 
            {...register('tariff')} 
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all"
          >
            <option value="">اختر التعريفة لربط العداد ...</option>
            {tariffs?.map((tariff: Tariff) => (
              <option key={tariff.id} value={tariff.id}>
                {tariff.name}
              </option>
            ))}
          </select>
        </div>
        
        {/* Region and District */}
        <div >
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              المنطقة والحي <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select 
                required
                {...register('region')} 
                className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all"
              >
                <option value="">اختر المنطقة الإدارية...</option>
                {regions?.map((reg: Region) => (
                  <option key={reg.id} value={reg.id}>{reg.name}</option>
                ))}
              </select>
              <select 
                required 
                {...register('district')} 
                className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all"
              >
                <option value="">اختر الحي أو المربع...</option>
                {availableDistricts?.map((dist: District) => (
                  <option key={dist.id} value={dist.id}>{dist.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Address */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            العنوان التفصيلي <span className="text-rose-500">*</span>
          </label>
          <input 
            required
            placeholder="الشارع، رقم المبنى..."
            {...register('address')} 
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all" 
          />
        </div>

        {/* Initial Reading & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">الحالة التشغيلية</label>
            <select 
              {...register('status')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all"
            >
              <option value="Active">نشط </option>
              <option value="Inactive">موقوف عن الخدمة</option>
              <option value="Maintenance">تحت الصيانة والمعايرة</option>
            </select>
          </div>

          {meter?.id ?(
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-1.5">
                القراءة الحالية للعداد (م³) <span className="text-rose-500">*</span>
              </label>
              <input 
                type="number" 
                step="0" 
                defaultValue="0" 
                {...register('current_reading')} 
                className="w-full px-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all text-right" 
                // dir="ltr"
              />
            </div>
          ):(null)}
        </div>

        {/* Action Footer */}
        <div className="pt-5 border-t border-slate-100 flex items-center justify-end gap-3">
          <button 
            type="button" 
            onClick={onClose} 
            className="px-4 py-2.5 text-xs font-bold text-slate-900 bg-slate-200 hover:bg-slate-300 rounded-md transition-colors"
          >
            إلغاء
          </button>
          <button 
            type="submit" 
            disabled={mutation.isPending} 
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 rounded-md shadow-md shadow-cyan-600/20 disabled:opacity-50 transition-all"
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <>
                <Check size={16} />
                <span>{meter?.id ? 'تحديث العداد' : 'اعتماد العداد'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
