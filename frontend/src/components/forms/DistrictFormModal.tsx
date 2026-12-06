import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { MapPin, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { District, Region, User } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface DistrictFormData {
  name: string;
  region: number | string;
  collector?: number | string | null;
  note?: string;
}

interface DistrictFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  district?: District | null;
  defaultRegionId?: number | string | null;
}

export function DistrictFormModal({ 
  isOpen, 
  onClose, 
  district, 
  defaultRegionId 
}: DistrictFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<DistrictFormData>();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (district) {
      setValue('name', district.name);
      setValue('region', district.region);
      setValue('collector', district.collector || '');
      setValue('note', district.note || '');
    } else {
      reset({
        name: '',
        region: defaultRegionId || '',
        collector: '',
        note: '',
      });
    }
  }, [district, defaultRegionId, setValue, reset, isOpen]);

  const { data: regions } = useQuery<Region[]>({
    queryKey: ['regions'],
    queryFn: () => api.get('customers/regions/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ['users-list-collectors'],
    queryFn: () => api.get('customers/users/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const mutation = useMutation({
    mutationFn: (data: DistrictFormData) => {
      const payload = {
        ...data,
        collector: data.collector ? Number(data.collector) : null,
        region: Number(data.region),
      };
      if (district && district.id) {
        return api.put(`customers/districts/${district.id}/`, payload);
      }
      return api.post('customers/districts/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['districts'] });
      queryClient.invalidateQueries({ queryKey: ['regions'] });
      toast.success(district ? 'تم تعديل بيانات الحي بنجاح' : 'تم إضافة الحي الجديد بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ الحي'));
    }
  });

  const onSubmit = (data: DistrictFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={district?.id ? 'تعديل بيانات الحي' : 'إضافة حي سكني جديد'}
      subtitle={district?.id ? `تحديث بيانات الحي #${district.name}` : 'ربط حي سكني جديد بالمنطقة الإدارية التابع لها'}
      icon={<MapPin size={20} />}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">

        {/* District Name */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            اسم الحي السكني <span className="text-rose-500">*</span>
          </label>
          <input
            required
            {...register('name')}
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
          />
        </div>

        {/* Region Selection */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            المنطقة الإدارية التابع لها <span className="text-rose-500">*</span>
          </label>
          <select
            required
            {...register('region')}
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
          >
            <option value="">اختر المنطقة التابع لها هذا الحي...</option>
            {regions?.map((reg: Region) => (
              <option key={reg.id} value={reg.id}>
                {reg.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 mt-1">تضم المنطقة الواحدة عدة أحياء ومربعات سكنية</p>
        </div>

        {/* Collector Selection */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            المحصل المسؤول عن للحي <span className="text-rose-500">*</span>
          </label>
          <select
            required
            {...register('collector')}
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
          >
            <option value="">اختر المحصل المسؤول عن هذا الحي...</option>
            {users?.map((u: User) => (
              <option key={u.id} value={u.id}>
                {u.full_name || u.username} {u.role === 'Collector' ? '(محصل مالي)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Note  */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            ملاحظات
          </label>
          <textarea
            rows={3}
            placeholder="أي تفاصيل أو ملاحظات إضافية حول الحي..."
            {...register('note')}
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
          />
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
                <span>{district?.id ? 'تحديث الحي' : 'حفظ الحي السكني'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
