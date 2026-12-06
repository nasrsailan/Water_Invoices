import { useForm, useWatch } from 'react-hook-form';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect, useState, useMemo } from 'react';
import { FileText, Check, Loader2, Info, RotateCcw, Tag ,Layers} from 'lucide-react';
import { toast } from '../ui/Toast';
import type { Invoice, Customer, MeterReading, Discount } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface InvoiceFormData {
  customer: number | string;
  reading?: number | string;
  due_date: string;
  status?: string;
}

interface InvoiceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice?: Partial<Invoice> | null;
}

export function InvoiceFormModal({ isOpen, onClose, invoice }: InvoiceFormModalProps) {
  const { register, handleSubmit, reset, setValue, control } = useForm<InvoiceFormData>();
  const queryClient = useQueryClient();

  const selectedCustomerId = useWatch({ control, name: 'customer' });
  const selectedReadingId = useWatch({ control, name: 'reading' });

  const [manualSubscription, setManualSubscription] = useState<number | null>(null);
  const [manualTariff, setManualTariff] = useState<number | null>(null);
  const [selectedDiscountId, setSelectedDiscountId] = useState<string>('');
  const [manualDiscountAmount, setManualDiscountAmount] = useState<number | null>(null);

  // 1. Fetch Customers List
  const { data: customers } = useQuery<Customer[]>({
    queryKey: ['customers-list'],
    queryFn: () => api.get('customers/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  // 2. Fetch Readings List
  const { data: readings } = useQuery<MeterReading[]>({
    queryKey: ['readings-list'],
    queryFn: () => api.get('meters/readings/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  // 3. Fetch Discounts List
  const { data: discounts } = useQuery<Discount[]>({
    queryKey: ['discounts-list'],
    queryFn: () => api.get('billing/discounts/').then(res => res.data.results || res.data),
    enabled: isOpen,
  });

  // Filter readings: only for selected customer AND only unbilled (or current invoice's reading if editing)
  const customerReadings = useMemo(() => {
    if (!selectedCustomerId || !readings) return [];
    return readings.filter((r: MeterReading) => {
      const isSameCustomer = Number(r.customer_id) === Number(selectedCustomerId);
      const isCurrentReading = invoice && Number(invoice.reading) === Number(r.id);
      const isUnbilled = r.status !== 'Billed';
      return isSameCustomer && (isUnbilled || isCurrentReading);
    });
  }, [selectedCustomerId, readings, invoice]);

  // Selected reading object
  const currentReadingObj = useMemo(() => {
    if (!selectedReadingId || !readings) return null;
    return readings.find((r: MeterReading) => Number(r.id) === Number(selectedReadingId));
  }, [selectedReadingId, readings]);

  // Form Reset and Populate
  useEffect(() => {
    if (invoice) {
      setValue('customer', invoice.customer ?? '');
      setValue('reading', invoice.reading || '');
      setValue('due_date', invoice.due_date ?? '');
      setManualSubscription(invoice.tax_amount != null ? Number(invoice.tax_amount) : null);
      // setManualTariff(invoice.tax_amount != null ? Number(invoice.tax_amount) : null);
      setSelectedDiscountId(invoice.discount ? String(invoice.discount) : '');
      setManualDiscountAmount(invoice.discount_amount != null ? Number(invoice.discount_amount) : 0);
    } else {
      reset();
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      setValue('due_date', nextMonth.toISOString().split('T')[0]);
      setValue('status', 'Unpaid');
      setManualSubscription(null);
      setManualTariff(null);
      setSelectedDiscountId('');
      setManualDiscountAmount(null);
    }
  }, [invoice, setValue, reset, isOpen]);

  // Handle passed reading (e.g. from Readings page)
  useEffect(() => {
    if (isOpen && !invoice && selectedReadingId && readings) {
      const match = readings.find((r: MeterReading) => Number(r.id) === Number(selectedReadingId));
      if (match && match.customer_id) {
        setValue('customer', match.customer_id);
      }
    }
  }, [isOpen, invoice, selectedReadingId, readings, setValue]);

  // Reset reading if selected customer changes and reading doesn't belong to them
  useEffect(() => {
    if (selectedCustomerId && selectedReadingId && customerReadings.length > 0) {
      const belongs = customerReadings.some((r: MeterReading) => Number(r.id) === Number(selectedReadingId));
      if (!belongs) {
        setValue('reading', '');
        setManualSubscription(null);
        setManualTariff(null);
      }
    } else if (!selectedCustomerId) {
      setValue('reading', '');
      setManualSubscription(null);
      setManualTariff(null);
    }
  }, [selectedCustomerId, customerReadings, selectedReadingId, setValue]);

  // Pricing calculations
  const unitPrice = currentReadingObj?.tariff_price != null 
    ? Number(currentReadingObj.tariff_price) 
    : 0;

  const consumption = currentReadingObj ? Number(currentReadingObj.consumption || 0) : 0;
  const subtotal = consumption * unitPrice;

  // Subscription Fee from associated tariff
  const defaultSubscription = currentReadingObj?.tariff_fixed_fee != null
    ? Number(currentReadingObj.tariff_fixed_fee)
    : 0;

  const effectiveSubscription = manualSubscription !== null ? manualSubscription : defaultSubscription;
  const effectiveTariff = manualTariff !== null ? manualTariff : unitPrice;

  // Selected discount calculation
  const activeDiscountObj = useMemo(() => {
    if (!selectedDiscountId || !discounts) return null;
    return discounts.find((d: Discount) => Number(d.id) === Number(selectedDiscountId));
  }, [selectedDiscountId, discounts]);

  const calculatedDiscountAmount = useMemo(() => {
    if (!activeDiscountObj) return 0;
    if (activeDiscountObj.discount_type === 'Percentage') {
      return (subtotal * Number(activeDiscountObj.price || 0)) / 100;
    }
    return Number(activeDiscountObj.price || 0);
  }, [activeDiscountObj, subtotal]);

  const effectiveDiscount = manualDiscountAmount !== null ? manualDiscountAmount : calculatedDiscountAmount;

  // Final Total: subtotal + subscription - discount
  const finalTotal = Math.max(0, subtotal + effectiveSubscription - effectiveDiscount);

  const mutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => {
      if (invoice?.id) {
        return api.put(`billing/${invoice.id}/`, data);
      }
      return api.post('billing/', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['readings'] });
      toast.success(invoice?.id ? 'تم تعديل بيانات الفاتورة بنجاح' : 'تم إصدار الفاتورة الجديدة بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ الفاتورة'));
    }
  });

  const onSubmit = (data: InvoiceFormData) => {
    const payload = {
      customer: Number(data.customer),
      reading: data.reading ? Number(data.reading) : null,
      due_date: data.due_date,
      subtotal: subtotal,
      tax_amount: effectiveSubscription, // Subscription fee based on tariff
      discount: selectedDiscountId ? Number(selectedDiscountId) : null,
      discount_amount: effectiveDiscount,
      total_amount: finalTotal,
      status: data.status || 'Unpaid',
    };
    mutation.mutate(payload);
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title={invoice ? 'تعديل بيانات الفاتورة' : 'إنشاء فاتورة استهلاك جديدة'}
      subtitle={invoice ? `تحديث الفاتورة رقم #${invoice.invoice_number}` : 'إصدار مطالبة مالية رسمية بحق المشترك واحتساب المبلغ ورسوم الاشتراك والخصم'}
      icon={<FileText size={20} />}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        {/* Customer Select */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            المشترك  <span className="text-rose-500">*</span>
          </label>
          <select 
            required 
            {...register('customer')} 
            className="w-full px-4 py-2.5 text-[13px] bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
          >
            <option value="">اختر المشترك من القائمة...</option>
            {customers?.map((customer: Customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name} 
              </option>
            ))}
          </select>
        </div>

        {/* Reading Select */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            القراءة (غير مفوترة) <span className="text-rose-500">*</span>
          </label>
          <select 
            required
            {...register('reading')} 
            disabled={!selectedCustomerId}
            className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all disabled:opacity-60 disabled:bg-slate-100"
          >
            {!selectedCustomerId ? (
              <option value=""> الرجاء اختيار المشترك أولاً </option>
            ) : customerReadings.length === 0 ? (
              <option value=""> لا توجد قراءات غير مفوترة لهذا المشترك </option>
            ) : (
              <>
                <option value="">اختر القراءة المراد فوترتها...</option>
                {customerReadings.map((reading: MeterReading) => (
                  <option key={reading.id} value={reading.id}>
                    عداد: {reading.meter_serial} | تاريخ: {reading.reading_date} | استهلاك: {reading.consumption} م³ {reading.tariff_name ? `(${reading.tariff_name})` : ''}
                  </option>
                ))}
              </>
            )}
          </select>
          {selectedCustomerId && customerReadings.length === 0 && (
            <p className="text-[11px] text-amber-600 mt-1 flex items-center gap-1 font-medium">
              <Info size={12} />
              جميع قراءات هذا المشترك مفوترة مسبقاً، يرجى تسجيل قراءة جديدة أولاً من صفحة القراءات.
            </p>
          )}

          {currentReadingObj && (
            <div className="mt-2 p-2.5 bg-sky-50/70 border border-sky-200/70 rounded-md flex items-center justify-between text-xs">
              <span className="font-medium text-sky-900">
                التعريفة المرتبطة بالعداد: <strong className="text-sky-700 font-medium">{currentReadingObj.tariff_name || 'عامة'}</strong>
              </span>
              <span className="font-sans text-sky-800 bg-white px-2 py-0.5 rounded border border-sky-200">
                سعر الوحدة: {unitPrice} ريال | رسوم الاشتراك: {defaultSubscription} ريال
              </span>
            </div>
          )}
        </div>

        {/* Due date */}
        <div>
          <label className="block text-sm font-medium text-slate-900 mb-1.5">
            تاريخ الاستحقاق الأخير <span className="text-rose-500">*</span>
          </label>
          <input 
            required 
            type="date" 
            {...register('due_date')} 
            className="w-full px-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all" 
          />
        </div>

        {/* Dynamic Financial Calculation Card */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between text-sm text-slate-900 font-medium border-b border-slate-200/60 pb-2">
            <span className='flex items-center '>
            <Layers size={14} className="text-sky-600 ml-1" />
            احتساب استهلاك المياه والرسوم 
            </span>
            <span className="text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-md border border-sky-200 font-sans text-[11px]">
              سعر الوحدة: {unitPrice} ريال
            </span>
          </div>

          <div className="flex items-center gap-2">
            {manualSubscription !== null && (
              <button
                type="button"
                onClick={() => setManualSubscription(null)}
                className="text-[10px] text-slate-500 hover:text-sky-600 flex items-center gap-0.5 font-bold transition-colors"
                title="استعادة رسم اشتراك التعريفة الافتراضية"
              >
                <RotateCcw size={10} /> استعادة من التعريفة ({defaultSubscription} ريال)
              </button>
            )}
          </div>
          
          {/* Tariff  Field (Replaces Tax Field) */}
          <div className="bg-white p-3 rounded-xl border border-slate-200/70 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <span>قيمة الوحدة (بناءً على التعريفة المرتبطة) :</span>
              </label>
            </div>
            <input 
              type="number" 
              step="1" 
              value={effectiveTariff}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 0;
                setManualTariff(val);
              }}
              placeholder="0"
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-right font-bold text-slate-800" 
            />
            <p className="text-[11px] text-slate-400 mt-1">
              مأخوذة تلقائياً من التعريفة المرتبطة بعداد المشترك ({unitPrice} ريال).
            </p>
          </div>

          {/* Subscription Fee Field (Replaces Tax Field) */}
          <div className="bg-white p-3 rounded-xl border border-slate-200/70 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <span>رسوم الاشتراك (بناءً على التعريفة المرتبطة) :</span>
              </label>
            </div>
            <input 
              type="number" 
              step="1" 
              value={effectiveSubscription}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 0;
                setManualSubscription(val);
              }}
              placeholder="0"
              className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all text-right font-bold text-slate-800" 
            />
            <p className="text-[11px] text-slate-400 mt-1">
              مأخوذة تلقائياً من التعريفة المرتبطة بعداد المشترك ({defaultSubscription} ريال).
            </p>
          </div>

          {/* Discount Field */}
          <div className="bg-white p-3 rounded-xl border border-slate-200/70 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Tag size={13} className="text-emerald-600" />
                <span>الخصم والتخفيض :</span>
              </label>
              {manualDiscountAmount !== null && (
                <button
                  type="button"
                  onClick={() => setManualDiscountAmount(null)}
                  className="text-[10px] text-slate-500 hover:text-emerald-600 flex items-center gap-0.5 font-bold transition-colors"
                >
                  <RotateCcw size={10} /> إعادة حساب الخصم
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <select
                  value={selectedDiscountId}
                  onChange={(e) => {
                    setSelectedDiscountId(e.target.value);
                    setManualDiscountAmount(null);
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium text-slate-800"
                >
                  <option value="">بدون خصم (0 ريال)</option>
                  {discounts?.filter((d: Discount) => d.is_active).map((d: Discount) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.discount_type === 'Percentage' ? `${d.price}%` : `${d.price} ريال`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="relative">
                  <input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="مبلغ الخصم (ريال)"
                    value={effectiveDiscount}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setManualDiscountAmount(val);
                    }}
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-right font-bold text-emerald-700"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-sans pointer-events-none">
                    ريال
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Final Calculated Total Display */}
          <div className="bg-gradient-to-r from-sky-500/10 via-blue-500/10 to-indigo-500/10 border border-sky-200/80 rounded-xl p-3.5 flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold text-sky-950 block">
                المبلغ الإجمالي المستحق:
              </span>
              <span className="text-[10px] text-sky-700 font-medium">
                (الاستهلاك {subtotal} + اشتراك {effectiveSubscription} - خصم {effectiveDiscount})
              </span>
            </div>
            <div className="text-xl font-black text-sky-700 font-mono">
              {finalTotal} <span className="text-xs font-sans font-bold">ريال</span>
            </div>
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
            disabled={mutation.isPending || !selectedReadingId} 
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 rounded-xl shadow-md shadow-sky-600/20 disabled:opacity-50 transition-all"
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>جاري المعالجة...</span>
              </>
            ) : (
              <>
                <Check size={16} />
                <span>{invoice ? 'تحديث الفاتورة' : 'اعتماد وإصدار الفاتورة'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
