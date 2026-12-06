import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { CreditCard, Check, Loader2, Info } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { Payment, Invoice, Customer, User, PaymentMethod } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface PaymentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment?: Payment | null;
}

interface PaymentFormData {
  customer: string | number;
  invoice?: string | number | null;
  amount: string | number;
  payment_method: PaymentMethod;
  collected_by?: string | number | null;
  reference_number?: string;
  note?: string;
}

export function PaymentFormModal({ isOpen, onClose, payment }: PaymentFormModalProps) {
  const { register, handleSubmit, reset, setValue, watch } = useForm<PaymentFormData>();
  const queryClient = useQueryClient();
  const selectedCustomerId = watch('customer');

  useEffect(() => {
    if (payment) {
      setValue('customer', payment.customer || '');
      setValue('invoice', payment.invoice || '');
      setValue('amount', payment.amount);
      setValue('payment_method', payment.payment_method || 'Cash');
      setValue('collected_by', payment.collected_by || '');
      setValue('reference_number', payment.reference_number || '');
    } else {
      reset({
        customer: '',
        invoice: '',
        amount: '',
        payment_method: 'Cash',
        collected_by: '',
        reference_number: ''
      });
    }
  }, [payment, setValue, reset, isOpen]);

  const { data: invoices } = useQuery<Invoice[]>({
    queryKey: ['invoices-list'],
    queryFn: () => api.get('billing/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const { data: customers } = useQuery<Customer[]>({
    queryKey: ['customers-list'],
    queryFn: () => api.get('customers/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ['users-list-collectors'],
    queryFn: () => api.get('customers/users/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  // Filter invoices for chosen customer that are not yet fully paid
  const filteredInvoices = invoices?.filter((inv: Invoice) => 
    inv.customer?.toString() === selectedCustomerId?.toString() && 
    inv.status !== 'Paid'
  );

  const mutation = useMutation({
    mutationFn: (data: PaymentFormData) => {
      const cleanData = { 
        ...data, 
        customer: data.customer ? Number(data.customer) : null,
        invoice: data.invoice && data.invoice !== '' ? Number(data.invoice) : null,
        amount: Number(data.amount),
        collected_by: data.collected_by && !isNaN(Number(data.collected_by)) ? Number(data.collected_by) : null,
        reference_number: data.reference_number || null,
      };
      if (payment) {
        return api.put(`payments/${payment.id}/`, cleanData);
      }
      return api.post('payments/', cleanData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices-list'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customers-list'] });
      queryClient.invalidateQueries({ queryKey: ['customers-accounts'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      toast.success(payment ? 'تم تحديث بيانات سند القبض بنجاح' : 'تم اعتماد وترحيل سند القبض بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ سند القبض'));
    }
  });

  const onSubmit = (data: PaymentFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title={payment ? 'تعديل سند القبض' : 'تسجيل عملية سداد وسند قبض'}
      subtitle={payment ? `تحديث بيانات السند #${payment.id}` : 'إثبات تحصيل مبالغ مالية وإيداعها في حساب المشترك'}
      icon={<CreditCard size={20} />}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        {/* Customer and Invoices */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              المشترك المسدد <span className="text-rose-500">*</span>
            </label>
            <select 
              required 
              {...register('customer')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            >
              <option value="">اختر المشترك أولاً...</option>
              {customers?.map((customer: Customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} 
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">الفاتورة المستهدفة</label>
            <select 
              {...register('invoice')} 
              disabled={!selectedCustomerId}
              className={`w-full px-4 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all ${
                !selectedCustomerId ? 'bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <option value="">إيداع حر على الحساب (توزيع تلقائي)...</option>
              {filteredInvoices?.map((invoice: Invoice) => (
                <option key={invoice.id} value={invoice.id}>
                  فاتورة #{invoice.invoice_number} (المتبقي: {invoice.remaining_amount || invoice.total_amount})
                </option>
              ))}
            </select>
          </div>
        </div>

        {!selectedCustomerId && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200/60">
            <Info size={14} className="text-sky-500" />
            <span>اختر المشترك لعرض قائمة الفواتير غير المسددة المترتبة عليه.</span>
          </div>
        )}

        {/* Amount & Payment Method */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              المبلغ المدفوع (ريال) <span className="text-rose-500">*</span>
            </label>
            <input 
              required 
              type="number" 
              step="1" 
              disabled={!!payment}
              {...register('amount')} 
              className={`w-full px-4 py-2.5 text-sm font-mono border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-right ${
                payment ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed' : 'bg-slate-50 border-slate-200'
              }`}
            />
            {payment && (
              <span className="text-[10px] text-slate-400 mt-1 block">
                مبلغ السند غير قابل للتعديل بعد الترحيل للحفاظ على اتساق الحسابات
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              طريقة الدفع / التحصيل <span className="text-rose-500">*</span>
            </label>
            <select 
              {...register('payment_method')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            >
              <option value="Cash">نقداً (في الصندوق)</option>
              <option value="Bank Transfer">تحويل بنكي / سداد</option>
              <option value="Credit Card">بطاقة مدى / ائتمان (POS)</option>
              <option value="Check">شيك مصرفي معتمد</option>
            </select>
          </div>
        </div>

        {/* Collector & Reference Number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">المحصل / الصراف المسؤول</label>
            <select 
              {...register('collected_by')} 
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all" 
            >
              <option value="">المتحصل</option>
              {users?.map((u: User) => (
                <option key={u.id} value={u.id}>
                  {u.full_name || u.username} {u.role === 'Collector' ? '(محصل مالي)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الإيصال / المرجع البنكي</label>
            <input 
              placeholder="رقم مرجع التحويل أو العملية"
              {...register('reference_number')} 
              className="w-full px-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-right" 
            />
          </div>
        </div>

        {/* Action Footer */}
        <div className="pt-5 border-t border-slate-100 flex items-center justify-end gap-3">
          <button 
            type="button" 
            onClick={onClose} 
            className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            إلغاء
          </button>
          <button 
            type="submit" 
            disabled={mutation.isPending} 
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl shadow-md shadow-emerald-600/20 disabled:opacity-50 transition-all"
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <>
                <Check size={16} />
                <span>{payment ? 'تحديث السند' : 'اعتماد وترحيل السند'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
