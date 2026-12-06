import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { Tag, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { Discount } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface DiscountFormData {
  name: string;
  discount_type: 'Fixed' | 'Percentage';
  price: number;
  note?: string;
  is_active: boolean;
}

interface DiscountFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  discount?: Discount | null;
}

export function DiscountFormModal({ isOpen, onClose, discount }: DiscountFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<DiscountFormData>();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (discount) {
      setValue('name', discount.name || '');
      setValue('discount_type', discount.discount_type || 'Fixed');
      setValue('price', Number(discount.price) || 0);
      setValue('note', discount.note || '');
      setValue('is_active', discount.is_active ?? true);
    } else {
      reset({
        name: '',
        discount_type: 'Fixed',
        price: 0,
        note: '',
        is_active: true,
      });
    }
  }, [discount, setValue, reset, isOpen]);

  const mutation = useMutation({
    mutationFn: (data: DiscountFormData) => {
      if (discount && discount.id) {
        return api.put(`billing/discounts/${discount.id}/`, data);
      }
      return api.post('billing/discounts/', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['discounts'] });
      toast.success(discount ? 'تم تحديث بيانات الخصم بنجاح' : 'تم إضافة الخصم الجديد بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ الخصم'));
    }
  });

  const onSubmit = (data: DiscountFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={discount ? 'تعديل بيانات الخصم' : 'إضافة خصم أو تخفيض جديد'}
      subtitle="تعريف الخصومات الثابتة أو النسبية على فواتير المشتركين"
      icon={<Tag size={20} className="text-blue-600" />}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            اسم الخصم / التخفيض <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="مثال: خصم الأسر المستحقة، خصم خاص"
            {...register('name', { required: true })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              نوع الخصم <span className="text-rose-500">*</span>
            </label>
            <select
              {...register('discount_type', { required: true })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            >
              <option value="Fixed">مبلغ ثابت (ريال)</option>
              <option value="Percentage">نسبة مئوية (%)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              قيمة الخصم <span className="text-rose-500">*</span>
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
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            الحالة
          </label>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="is_active_discount"
              {...register('is_active')}
              className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
            />
            <label htmlFor="is_active_discount" className="text-xs font-medium text-slate-700 cursor-pointer">
              خصم نشط ومتاح للتطبيق على الفواتير
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            ملاحظات
          </label>
          <textarea
            rows={2}
            placeholder="شروط أو تفاصيل حول هذا الخصم..."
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
            <span>{discount ? 'حفظ التعديلات' : 'إضافة الخصم'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
