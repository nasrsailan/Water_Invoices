import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { User, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { Customer, Region, District } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface CustomerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer?: Customer | null;
}

interface CustomerFormData {
  name: string;
  civil_id: string;
  phone: string;
  installed_date?: string;
  region?: string | number;
  district?: string | number;
  address?: string;
  status: 'Active' | 'Inactive';
}

export function CustomerFormModal({ isOpen, onClose, customer }: CustomerFormModalProps) {
  const { register, handleSubmit, reset, setValue, watch } = useForm<CustomerFormData>();
  const queryClient = useQueryClient();
  const selectedRegion = watch('region');

  useEffect(() => {
    if (customer) {
      setValue('name', customer.name);
      setValue('civil_id', customer.civil_id);
      setValue('phone', customer.phone);
      setValue('installed_date', customer.installed_date);
      setValue('region', customer.region);
      setValue('district', customer.district ?? undefined);
      setValue('address', customer.address);
      setValue('status', customer.status);
    } else {
      reset({ 
        status: 'Active',
        installed_date: new Date().toISOString().split('T')[0] ,
        name: null,
        civil_id: null,
        phone: null,
        region: null ,
        district: null ,
        address: null,
      });
    }
  }, [customer, setValue, reset, isOpen]);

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
    mutationFn: (data: CustomerFormData) => {
      if (customer) {
        return api.put(`customers/${customer.id}/`, data);
      }
      return api.post('customers/', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success(customer ? 'تم تحديث بيانات المشترك بنجاح' : 'تم إضافة المشترك الجديد بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ بيانات المشترك'));
    }
  });

  const onSubmit = (data: CustomerFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title={customer ? 'تعديل بيانات المشترك' : 'إضافة مشترك جديد للنظام'}
      subtitle={customer ? `تحديث السجل للمشترك رقم #${customer.id}` : 'إدخال بيانات المشترك الجديد لربطه بشبكة التوزيع'}
      icon={<User size={20} />}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        {/* Full Name */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            الاسم الكامل للمشترك <span className="text-rose-500">*</span>
          </label>
          <input 
            required 
            {...register('name')} 
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all" 
          />
        </div>
        
        {/* Civil ID and Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              رقم الهوية  <span className="text-rose-500">*</span>
            </label>
            <input 
              required 
              {...register('civil_id')} 
              className="w-full px-4 py-2.5 text-sm font-sans bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              رقم الهاتف المحمول <span className="text-rose-500">*</span>
            </label>
            <input 
              required 
              {...register('phone')} 
              className="w-full px-4 py-2.5 text-sm font-sans bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-right" 
              dir="ltr" 
            />
          </div>
        </div>

        {/* Region and District */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            المنطقة والحي <span className="text-rose-500">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select 
              required
              {...register('region')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
            >
              <option value="">اختر المنطقة الإدارية...</option>
              {regions?.map((reg: Region) => (
                <option key={reg.id} value={reg.id}>{reg.name}</option>
              ))}
            </select>
            <select 
              required 
              {...register('district')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
            >
              <option value="">اختر الحي أو المربع...</option>
              {availableDistricts?.map((dist: District) => (
                <option key={dist.id} value={dist.id}>{dist.name}</option>
              ))}
            </select>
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

        {/* Date & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              تاريخ الاشتراك <span className="text-rose-500">*</span>
            </label>
            <input 
              required
              type="date" 
              {...register('installed_date')} 
              className="w-full px-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 transition-all" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">حالة الاشتراك</label>
            <select 
              {...register('status')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
            >
              <option value="Active">نشط </option>
              <option value="Inactive">موقف </option>
            </select>
          </div>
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
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 rounded-md shadow-md shadow-sky-600/20 disabled:opacity-50 transition-all"
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <>
                <Check size={16} />
                <span>{customer ? 'تحديث البيانات' : 'حفظ المشترك'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
