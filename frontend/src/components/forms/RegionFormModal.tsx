import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { Map, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { Region } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface RegionFormData {
  name: string;
  note?: string;
}

interface RegionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  region?: Region | null;
}

export function RegionFormModal({ isOpen, onClose, region }: RegionFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<RegionFormData>();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (region) {
      setValue('name', region.name);
      setValue('note', region.note || '');
    } else {
      reset({ name: '', note: '' });
    }
  }, [region, setValue, reset, isOpen]);

  const mutation = useMutation({
    mutationFn: (data: RegionFormData) => {
      if (region && region.id) {
        return api.put(`customers/regions/${region.id}/`, data);
      }
      return api.post('customers/regions/', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regions'] });
      toast.success(region ? 'تم تعديل بيانات المنطقة بنجاح' : 'تم إضافة المنطقة الجديدة بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ المنطقة'));
    }
  });

  const onSubmit = (data: RegionFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={region ? 'تعديل بيانات المنطقة' : 'إضافة منطقة إدارية جديدة'}
      subtitle="المناطق الجغرافية والإدارية لتجميع الأحياء وشبكات المياه"
      icon={<Map size={20} className="text-blue-600" />}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            اسم المنطقة <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            {...register('name', { required: true })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            ملاحظات
          </label>
          <textarea
            rows={3}
            placeholder="أي تفاصيل أو ملاحظات إضافية حول المنطقة..."
            {...register('note')}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-900 hover:bg-slate-300  bg-slate-200 rounded-md transition-colors"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors disabled:opacity-50"
          >
            {mutation.isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Check size={14} />
            )}
            <span>{region ? 'حفظ التعديلات' : 'إضافة المنطقة'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
