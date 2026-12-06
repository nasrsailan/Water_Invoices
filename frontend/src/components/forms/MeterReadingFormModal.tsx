import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { ClipboardCheck, AlertCircle, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { MeterReading, Meter } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface MeterReadingFormData {
  meter: number | string;
  value: number;
  reading_date: string;
  notes?: string;
  is_estimated?: boolean;
}

interface MeterReadingFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  reading?: Partial<MeterReading> | null;
}

export function MeterReadingFormModal({ isOpen, onClose, reading }: MeterReadingFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<MeterReadingFormData>();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (reading) {
      setValue('meter', reading.meter ?? '');
      setValue('value', reading.value ?? 0);
      setValue('reading_date', reading.reading_date ?? new Date().toISOString().split('T')[0]);
    } else {
      reset({
        meter: '',
        value: 0,
        reading_date: new Date().toISOString().split('T')[0]
      });
    }
  }, [reading, setValue, reset, isOpen]);

  const { data: meters } = useQuery<Meter[]>({
    queryKey: ['meters'],
    queryFn: () => api.get('meters/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const mutation = useMutation({
    mutationFn: (data: MeterReadingFormData) => {
      const payload = {
        ...data,
        meter: Number(data.meter),
        value: Number(data.value),
      };
      if (reading && reading.id) {
        return api.put(`meters/readings/${reading.id}/`, payload);
      }
      return api.post('meters/readings/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['readings'] });
      toast.success(reading && reading.id ? 'تم تعديل القراءة بنجاح' : 'تم تسجيل القراءة الجديدة بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء تسجيل القراءة'));
    }
  });

  const onSubmit = (data: MeterReadingFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title={reading?.id ? 'تعديل القراءة المسجلة' : 'تسجيل قراءة عداد جديدة'}
      subtitle={reading?.id ? `تحديث القراءة رقم #${reading.id}` : 'إدخال القراءة الحالية الظاهرة على شاشة العداد'}
      icon={<ClipboardCheck size={20} />}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        {mutation.isError && (
          <div className="flex items-center gap-2 bg-rose-50 text-rose-700 border border-rose-200/80 p-3.5 rounded-2xl text-xs font-semibold">
            <AlertCircle size={16} className="shrink-0 text-rose-500" />
            <span>
              {getApiErrorMessage(mutation.error, 'حدث خطأ أثناء الحفظ. تأكد من أن القراءة الجديدة أكبر من أو تساوي القراءة السابقة.')}
            </span>
          </div>
        )}

        {/* Meter Select */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            العداد المعني <span className="text-rose-500">*</span>
          </label>
          <select 
            required 
            {...register('meter')} 
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
          >
            <option value="">اختر العداد بالرقم التسلسلي أو اسم المشترك...</option>
            {meters?.map((meter: Meter) => (
              <option key={meter.id} value={meter.id}>
                {meter.serial_number} — ({meter.customer_name || 'بدون مشترك'}) [القراءة السابقة: {meter.current_reading} م³]
              </option>
            ))}
          </select>
        </div>
        
        {/* Value and Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              القراءة الحالية (م³) <span className="text-rose-500">*</span>
            </label>
            <input 
              required 
              type="number" 
              step="1" 
              {...register('value', { valueAsNumber: true })} 
              className="w-full px-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-right" 
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-900 mb-1.5">
              تاريخ أخذ القراءة <span className="text-rose-500">*</span>
            </label>
            <input 
              required 
              type="date" 
              {...register('reading_date')} 
              className="w-full px-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all" 
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">ملاحظات</label>
          <textarea 
            placeholder="أي ملاحظات حول سلامة العداد أو حالة الختم ..."
            {...register('notes')} 
            className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all" 
            rows={3} 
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
                <span>{reading?.id ? 'تحديث القراءة' : 'تأكيد وحفظ القراءة'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
