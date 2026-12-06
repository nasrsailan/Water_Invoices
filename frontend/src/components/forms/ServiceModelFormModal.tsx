import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { Wrench, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { ServiceModel } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface ServiceModelFormData {
  name: string;
  service_price: number;
  status: 'Active' | 'Inactive';
  template?: string;
  note?: string;
}

interface ServiceModelFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  serviceModel?: ServiceModel | null;
}

export function ServiceModelFormModal({ isOpen, onClose, serviceModel }: ServiceModelFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<ServiceModelFormData>();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (serviceModel) {
      setValue('name', serviceModel.name || '');
      setValue('service_price', Number(serviceModel.service_price) || 0);
      setValue('status', serviceModel.status || 'Active');
      setValue('template', serviceModel.template || '');
      setValue('note', serviceModel.note || '');
    } else {
      reset({
        name: '',
        service_price: 0,
        status: 'Active',
        template: '',
        note: '',
      });
    }
  }, [serviceModel, setValue, reset, isOpen]);

  const mutation = useMutation({
    mutationFn: (data: ServiceModelFormData) => {
      if (serviceModel && serviceModel.id) {
        return api.put(`billing/service-models/${serviceModel.id}/`, data);
      }
      return api.post('billing/service-models/', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-models'] });
      toast.success(serviceModel ? 'تم تحديث نموذج الخدمة بنجاح' : 'تم إضافة نموذج الخدمة الجديد بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ نموذج الخدمة'));
    }
  });

  const onSubmit = (data: ServiceModelFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={serviceModel ? 'تعديل نموذج الخدمة' : 'إضافة نموذج خدمة جديد'}
      subtitle="تعريف أسعار الخدمات الإضافية المتاحة (فحص، تركيب، صيانة، إلخ)"
      icon={<Wrench size={20} className="text-blue-600" />}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            اسم الخدمة <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="مثال: فحص عداد، توصيل جديد، استبدال محبس"
            {...register('name', { required: true })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              سعر الخدمة (ريال) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              required
              placeholder="0"
              {...register('service_price', { required: true, valueAsNumber: true })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              الحالة <span className="text-rose-500">*</span>
            </label>
            <select
              {...register('status', { required: true })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            >
              <option value="Active">نشطة ومتاحة للطلب</option>
              <option value="Inactive">موقوفة مؤقتاً</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            الشروط ونموذج الاستمارة
          </label>
          <textarea
            rows={2}
            placeholder="الشروط أو المستندات المطلوبة لتنفيذ الخدمة..."
            {...register('template')}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            ملاحظات
          </label>
          <textarea
            rows={2}
            placeholder="أي ملاحظات إضافية..."
            {...register('note')}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
          >
            {mutation.isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Check size={14} />
            )}
            <span>{serviceModel ? 'حفظ التعديلات' : 'إضافة الخدمة'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
