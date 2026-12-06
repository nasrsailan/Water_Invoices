import { useEffect, useState, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { Receipt, Layers, Check, Loader2, Sparkles, Tag, Calculator,ShieldCheck } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { MeterReading, Discount } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface BillingPriceFormData {
  unit_price: string;
  subscription_fee: string;
  discount_id: string;
  discount_amount: string;
  consumptionval: string;
}

interface BillingPriceModalProps {
  isOpen: boolean;
  onClose: () => void;
  reading?: Partial<MeterReading> | null;
  isBulk?: boolean;
}

export function BillingPriceModal({ isOpen, onClose, reading, isBulk }: BillingPriceModalProps) {
  const queryClient = useQueryClient();

  const { data: discounts } = useQuery<Discount[]>({
    queryKey: ['discounts-list'],
    queryFn: () => api.get('billing/discounts/').then(res => res.data?.results || res.data),
    enabled: isOpen,
  });

  const [useTariffSubscription, setUseTariffSubscription] = useState(true);

  const { register, handleSubmit, reset, setValue, control } = useForm<BillingPriceFormData>({
    defaultValues: {
      unit_price: '0',
      subscription_fee: '0',
      discount_id: '',
      discount_amount: '0',
      consumptionval: '0',
    }
  });

  const selectedDiscountId = useWatch({ control, name: 'discount_id' });
  const unitPriceVal = useWatch({ control, name: 'unit_price' });
  const subscriptionVal = useWatch({ control, name: 'subscription_fee' });
  const discountAmountVal = useWatch({ control, name: 'discount_amount' });
  const consumptionvalue = useWatch({ control, name: 'consumptionval' });

  // Pre-fill values based on single reading or settings
  useEffect(() => {
    if (isOpen) {
      if (!isBulk && reading) {
        // Single reading: use reading's associated tariff
        const tariffPrice = reading.tariff_price != null ? String(reading.tariff_price) : '0';
        const tariffFee = reading.tariff_fixed_fee != null ? String(reading.tariff_fixed_fee) : '0';
        setValue('unit_price', tariffPrice);
        setValue('subscription_fee', tariffFee);
      } else {
        setValue('unit_price', '');
        setValue('subscription_fee', '');
      }
      setUseTariffSubscription(true);
      setValue('discount_id', '');
      setValue('discount_amount', '0');
    }
  }, [isOpen, reading, isBulk, setValue]);

  // Selected discount object
  const activeDiscount = useMemo(() => {
    if (!selectedDiscountId || !discounts) return null;
    return discounts.find((d: Discount) => String(d.id) === String(selectedDiscountId));
  }, [selectedDiscountId, discounts]);

  // When discount changes, calculate initial discount amount
  useEffect(() => {
    if (activeDiscount) {
      if (activeDiscount.discount_type === 'Percentage') {
          // if (!isBulk && reading) {
          // } else {
          //   setValue('discount_amount', String(activeDiscount.price)); // Percentage rate for bulk
          // }
        const consumption = reading ? Number(reading.consumption || 0) : Number(consumptionvalue) ;
        const price = Number(unitPriceVal || 0);
        const subtotal = consumption * price;
        const calc = (subtotal * Number(activeDiscount.price || 0)) / 100;
        setValue('discount_amount', String(calc));

      } else {
        setValue('discount_amount', String(activeDiscount.price || 0));
      }
    } else {
      setValue('discount_amount', '0');
    }
  }, [activeDiscount, isBulk, reading, unitPriceVal, setValue]);

  const mutation = useMutation({
    mutationFn: (data: BillingPriceFormData) => {
      const payload: Record<string, unknown> = {
        unit_price: data.unit_price,
        subscription_fee: data.subscription_fee,
        discount_id: data.discount_id ? Number(data.discount_id) : null,
        discount_amount: data.discount_amount ? Number(data.discount_amount) : 0,
      };

      if (isBulk) {
        return api.post('meters/readings/bulk_create_invoices/', payload);
      }
      return api.post(`meters/readings/${reading?.id}/create_invoice/`, payload);
    },
    onSuccess: (res: { data?: { message?: string } }) => {
      queryClient.invalidateQueries({ queryKey: ['readings'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      reset();
      onClose();
      toast.success(res?.data?.message || 'تم إصدار الفواتير بنجاح!');
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'حدث خطأ أثناء إنشاء الفاتورة.'));
    }
  });

  const onSubmit = (data: BillingPriceFormData) => {
    mutation.mutate(data);
  };

  if (!reading && !isBulk) return null;

  // Single reading calculation preview
  const singleConsumption = reading ? Number(reading.consumption || 0) : 0;
  const singleUnitPrice = Number(unitPriceVal || 0);
  const singleSubtotal = singleConsumption * singleUnitPrice;
  const singleSubscription = Number(subscriptionVal || 0);
  const singleDiscount = Number(discountAmountVal || 0);
  const singleTotal = Math.max(0, singleSubtotal + singleSubscription - singleDiscount);

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title={isBulk ? 'إصدار فواتير جماعية لجميع القراءات' : 'تسعير الاستهلاك وإصدار الفاتورة'}
      subtitle={
        isBulk 
          ? 'إصدار فواتير آلية لكافة القراءات غير المفوترة'
          : `تأكيد سعر الوحدة ورسوم الاشتراك وتطبيق الخصم للقراءة #${reading?.id}`
      }
      icon={isBulk ? <Layers size={20} /> : <Receipt size={20} />}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">

        {/* Banner info */}
        {isBulk ? (
          <div className="bg-sky-50 border border-sky-200/80 rounded-md p-3.5 flex items-start gap-2.5 text-xs text-sky-900 font-medium">
            <Sparkles size={18} className="text-sky-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-sky-950 text-sm mb-0.5">وضع الفوترة الشاملة التلقائية</p>
              <p className="text-sky-800/90 leading-relaxed">
                سيقوم النظام تلقائياً بقراءة التعريفة المسندة لعداد كل مشترك واحتساب سعر الوحدة ورسوم الاشتراك بشكل فردي دقيق، ما لم تحدد سعراً مخصصاً أدناه.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-gradient-to-r from-sky-50 to-blue-50 p-3.5 rounded-md border border-sky-200/80 space-y-2 text-[13px]">
            <div className="flex justify-between items-center text-slate-900">
              <span className="font-medium">العداد المعني:</span>
              <span className="font-sans font-medium bg-white px-2 py-0.5 rounded border border-sky-200">
                {reading.meter_serial}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-900">
              <span className="font-medium">المشترك:</span>
              <span className="font-medium text-slate-900">{reading.customer_name || 'غير محدد'}</span>
            </div>
            <div className="flex justify-between items-center text-slate-900 pt-1 border-t border-sky-200/60">
              <span className="font-medium">التعريفة المرتبطة:</span>
              <span className="font-medium font-sans text-salte-800">
                {reading.tariff_name || 'عامة'} (رسوم اشتراك: {reading.tariff_fixed_fee || 0} ريال)
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-900">
              <span className="font-medium">الاستهلاك المسجل:</span>
              <span className="font-medium text-salte-700 text-sm">{reading.consumption} م³</span>
            </div>
          </div>
        )}

        {/* Pricing Inputs */}
        <div className="space-y-3 bg-slate-50 border border-slate-200/80 rounded-md p-4">
        
          <div className="flex items-center gap-2 text-sm font-medium text-slate-900 pb-2 border-b border-slate-200/60">
            <Layers size={14} className="text-sky-600" />
            <span>تسعير الاستهلاك والرسوم</span>
          </div>

            <label className="text-[12px] text-slate-700 flex items-center gap-1 cursor-pointer font-medium">
              <input 
                type="checkbox" 
                checked={useTariffSubscription}
                onChange={(e) => setUseTariffSubscription(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-sky-600 focus:ring-sky-500"
              />
              <span>حسب تعريفة كل مشترك</span>
            </label>
          {/* {isBulk && (
          )} */}
            
          {useTariffSubscription ? (
            <div className="p-2.5 bg-sky-50 border border-sky-200/80 rounded-md text-xs text-sky-900 flex items-center gap-2">
              <ShieldCheck size={16} className="text-sky-600 shrink-0" />
              <span>سيتم تطبيق سعر الوحدة والاشتراك الافتراضي .</span>
            </div>
          ) : (
            <div className=" grid grid-cols-1 sm:grid-cols-2 gap-3">

              {/* Unit Price */}
              <div className="">
                <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
                  سعر المتر المكعب (ريال/م³)
                </label>
                <input 
                  type="number" 
                  step="1" 
                  required
                  min={0}
                  // placeholder={isBulk ? 'تلقائي من تعريفة كل عداد' : '0.00'}
                  // disabled={isBulk && useTariffSubscription}
                  {...register('unit_price')} 
                  // className="w-full px-4 py-2.5 text-sm font-sans bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all text-right font-bold text-slate-800" 
                  className="w-full px-4 py-2.5 text-sm font-sans border rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all text-right font-medium bg-white border-slate-200 text-slate-800"
                />
                {/* <p className="text-[11px] text-slate-400 mt-1">
                  {isBulk 
                    ? 'اتركه فارغاً لاعتماد سعر كل عداد حسب تعريفته.' 
                    : `محدد تلقائياً من تعريفة العداد (${reading?.tariff_name || 'افتراضي'}).`}
                </p> */}
              </div>

              {/* Subscription Fee */}
              <div className=""> 
                <label className="block text-[13px] font-medium text-slate-900 mb-1.5">
                  رسوم الاشتراك (ريال)
                </label>
                <input 
                  type="number" 
                  step="1" 
                  required
                  min={0}
                  // disabled={isBulk && useTariffSubscription}
                  // placeholder={isBulk && useTariffSubscription ? 'مأخوذ تلقائياً من كل تعريفة' : '0.00'}
                  {...register('subscription_fee')} 
                  className="w-full px-4 py-2.5 text-sm font-sans border rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all text-right font-medium bg-white border-slate-200 text-slate-800"
                />
                {/* <p className="text-[11px] text-slate-400 mt-1">
                  {isBulk && useTariffSubscription 
                    ? 'يطبق رسم الاشتراك الثابت المعرف في شريحة كل .'
                    : ''}
                </p> */}
              </div>
            </div>
          )}

          {/* Discount Section */}
          <div className="pt-2 border-t border-slate-200/60 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-900 ">
              {/* <label className="text-sm font-medium text-slate-900 flex items-center gap-1">
              </label> */}
                <Tag size={13} className="text-emerald-600" />
                <span>الخصومات والتخفيضات</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <select
                  {...register('discount_id')}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all font-medium text-slate-800"
                >
                  <option value="">بدون خصم </option>
                  {discounts?.filter((d: Discount) => d.is_active).map((d: Discount) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.discount_type === 'Percentage' ? `${d.price}%` : `${d.price} ريال`})
                    </option>
                  ))}
                </select>
              </div>
              {activeDiscount&&(
                <div>
                  <div className="relative">
                    <input
                      type="number"
                      disabled
                      step="1"
                      min="0"
                      {...register('discount_amount')}
                      className=" px-3 py-2.5 font-sans border border-slate-200 rounded-md transition-all text-right font-medium bg-slate-50 text-slate-600 border-slate-200"
                    />
                    <span className="absolute left-19 top-1/2 -translate-y-1/2 text-xs text-slate-900 font-sans pointer-events-none">
                      {activeDiscount?.discount_type === 'Percentage' ? '%' : 'ريال'}
                    </span>
                  </div>
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {isBulk 
                ? 'في حال تحديد خصم، سيتم تطبيقه على كافة الفواتير المصدرة ضمن هذه الدفعة.' 
                : 'يتم خصم هذا المبلغ من إجمالي قيمة الفاتورة المستحقة.'}
            </p>
          </div>
        </div>

        {/* Live Calculation Preview Card for Single Reading */}
        {!isBulk && reading && (
          <div className="bg-slate-50 border border-slate-200/80 rounded-md p-3.5 space-y-2.5 text-sm">
            <div className="flex items-center gap-1.5 font-medium text-slate-900 pb-1.5 border-b border-slate-200/60">
              <Calculator size={14} className="text-sky-600" />
              <span>معاينة احتساب الفاتورة:</span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="bg-white p-2 rounded-md border border-slate-200/60">
                <span className="text-[13px] text-slate-900 block font-medium">الاستهلاك</span>
                <span className="font-medium font-sans text-slate-800 text-xs">
                  {singleSubtotal.toFixed(0)} ريال
                </span>
              </div>
              <div className="bg-white p-2 rounded-md border border-slate-200/60">
                <span className="text-[13px] text-sky-600 block font-medium">الاشتراك</span>
                <span className="font-medium font-sans text-sky-700 text-xs">
                  {singleSubscription.toFixed(0)} ريال
                </span>
              </div>
              <div className="bg-white p-2 rounded-md border border-slate-200/60">
                <span className="text-[13px] text-emerald-600 block font-medium">الخصم</span>
                <span className="font-medium font-sans text-emerald-700 text-xs">
                  {singleDiscount.toFixed(0)} ريال
                </span>
              </div>
              <div className="flex">
              <span className="mt-5 ml-1">=</span>
              <div className="w-full bg-sky-50/90 p-2 rounded-md border border-sky-200">
                <span className="text-[13px] text-sky-900 block font-medium"> الإجمالي</span>
                <span className="font-medium font-sans text-sky-800 text-xs">
                  {singleTotal.toFixed(0)} ريال
                </span>
              </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Footer */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <button 
            type="button" 
            onClick={onClose} 
            className="px-4 py-2.5 text-xs font-bold  bg-slate-300/50 hover:bg-slate-300 rounded-md transition-colors"
          >
            إلغاء
          </button>
          <button 
            type="submit" 
            disabled={mutation.isPending} 
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 rounded-md shadow-md shadow-orange-500/20 disabled:opacity-50 transition-all"
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>جاري الاحتساب وإصدار الفواتير...</span>
              </>
            ) : (
              <>
                <Check size={16} />
                <span>{isBulk ? 'تأكيد وإصدار الفواتير الجماعية' : 'تأكيد واعتماد الفاتورة'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
