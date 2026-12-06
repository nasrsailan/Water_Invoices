import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { Layers, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { Tariff } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface TariffFormData {
  name: string;
  price: number;
  fixed_fee: number;
  note?: string;
  is_active: boolean;
}

interface TariffFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  tariff?: Tariff | null;
}

export function TariffFormModal({ isOpen, onClose, tariff }: TariffFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<TariffFormData>();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (tariff) {
      setValue('name', tariff.name || '');
      setValue('price', Number(tariff.price) || 0);
      setValue('fixed_fee', Number(tariff.fixed_fee) || 0);
      setValue('note', tariff.note || '');
      setValue('is_active', tariff.is_active ?? true);
    } else {
      reset({
        name: '',
        price: 0,
        fixed_fee: 0,
        note: '',
        is_active: true,
      });
    }
  }, [tariff, setValue, reset, isOpen]);

  const mutation = useMutation({
    mutationFn: (data: TariffFormData) => {
      if (tariff && tariff.id) {
        return api.put(`billing/tariffs/${tariff.id}/`, data);
      }
      return api.post('billing/tariffs/', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tariffs'] });
      toast.success(tariff ? 'تم تحديث بيانات شريحة التعريفة بنجاح' : 'تم إضافة التعريفة السعرية الجديدة بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ شريحة التعريفة'));
    }
  });

  const onSubmit = (data: TariffFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tariff ? 'تعديل شريحة التعريفة السعرية' : 'إضافة شريحة تعريفة جديدة'}
      subtitle="تحديد سعر المتر المكعب ورسوم الاشتراك الثابتة لشرائح المشتركين"
      icon={<Layers size={20} className="text-blue-600" />}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            اسم الشريحة / التعريفة <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="مثال: الشريحة الأولى (سكني)"
            {...register('name', { required: true })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              سعر المتر المكعب (ريال) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              required
              placeholder="0"
              {...register('price', { required: true, valueAsNumber: true })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              رسوم ثابتة دورية (ريال)
            </label>
            <input
              type="number"
              step="any"
              placeholder="0"
              {...register('fixed_fee', { valueAsNumber: true })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            الحالة
          </label>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="is_active_tariff"
              {...register('is_active')}
              className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
            />
            <label htmlFor="is_active_tariff" className="text-xs font-medium text-slate-700 cursor-pointer">
              شريحة نشطة ومتاحة للاستخدام في الفوترة
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            ملاحظات
          </label>
          <textarea
            rows={2}
            placeholder="ملاحظات توضيحية حول الشريحة..."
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
            <span>{tariff ? 'حفظ التعديلات' : 'إضافة التعريفة'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
