import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { Wrench, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { ServiceItem, ServiceModel, Customer } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface ServiceRequestFormData {
  customer: number | string;
  service_model: number | string;
  status: 'Pending' | 'Completed' | 'Cancelled';
  note?: string;
}

interface ServiceRequestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  service?: ServiceItem | null;
}

export function ServiceRequestFormModal({ isOpen, onClose, service }: ServiceRequestFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<ServiceRequestFormData>();
  const queryClient = useQueryClient();

  const { data: customers } = useQuery<Customer[]>({
    queryKey: ['customers-list-services'],
    queryFn: () => api.get('customers/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const { data: serviceModels } = useQuery<ServiceModel[]>({
    queryKey: ['service-models-select'],
    queryFn: () => api.get('billing/service-models/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  useEffect(() => {
    if (service) {
      setValue('customer', service.customer);
      setValue('service_model', service.service_model);
      setValue('status', service.status || 'Pending');
      setValue('note', service.note || '');
    } else {
      reset({
        customer: '',
        service_model: '',
        status: 'Pending',
        note: '',
      });
    }
  }, [service, setValue, reset, isOpen]);

  const mutation = useMutation({
    mutationFn: (data: ServiceRequestFormData) => {
      const payload = {
        ...data,
        customer: Number(data.customer),
        service_model: Number(data.service_model),
      };
      if (service && service.id) {
        return api.put(`billing/services/${service.id}/`, payload);
      }
      return api.post('billing/services/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services-list'] });
      toast.success(service ? 'تم تحديث طلب الخدمة بنجاح' : 'تم تسجيل طلب الخدمة الجديد بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء تسجيل طلب الخدمة'));
    }
  });

  const onSubmit = (data: ServiceRequestFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={service ? 'تعديل طلب الخدمة' : 'تسجيل طلب خدمة جديد لمشترك'}
      subtitle="ربط المشتركين بخدمات الصيانة، الفحص أو التركيبات الإضافية"
      icon={<Wrench size={20} className="text-blue-600" />}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            المشترك صاحب الطلب <span className="text-rose-500">*</span>
          </label>
          <select
            required
            {...register('customer', { required: true })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          >
            <option value="">-- اختر المشترك --</option>
            {customers?.map((c: Customer) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.phone ? `(${c.phone})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            الخدمة المطلوبة <span className="text-rose-500">*</span>
          </label>
          <select
            required
            {...register('service_model', { required: true })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          >
            <option value="">-- اختر نوع الخدمة --</option>
            {serviceModels?.map((sm: ServiceModel) => (
              <option key={sm.id} value={sm.id}>
                {sm.name} - ({sm.service_price} ريال)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            حالة الطلب <span className="text-rose-500">*</span>
          </label>
          <select
            {...register('status', { required: true })}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          >
            <option value="Pending">قيد التنفيذ / الانتظار</option>
            <option value="Completed">مكتمل وتم التنفيذ</option>
            <option value="Cancelled">ملغي</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            ملاحظات وتفاصيل العمل
          </label>
          <textarea
            rows={3}
            placeholder="موقع العمل أو تفاصيل إضافية لتنفيذ الخدمة..."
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
            <span>{service ? 'حفظ التعديلات' : 'تسجيل الطلب'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
