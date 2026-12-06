import React, { useState, useEffect, useMemo } from 'react';
import { Printer, X, FileCheck, Filter, Sparkles, AlertCircle } from 'lucide-react';
import { WaterBillPrint, type InvoicePrintData } from './WaterBillPrint';
import { printWaterBillsViaIframe } from '../../utils/printWaterBills';
import { toast } from '../ui/Toast';

import type { SystemSetting } from '../../types';

interface InvoicePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoices: InvoicePrintData[];
  settings?: Partial<SystemSetting> | null;
  title?: string;
  initialSingleInvoice?: InvoicePrintData | null;
}

const MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export const InvoicePrintModal: React.FC<InvoicePrintModalProps> = ({
  isOpen,
  onClose,
  invoices,
  settings,
  title = 'معاينة وطباعة الفواتير',
  initialSingleInvoice = null
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | 'Unpaid' | 'Paid' | 'Partial'>('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activePreset, setActivePreset] = useState<'current_month' | 'closest_month' | 'last_30' | 'all' | 'custom'>('current_month');
  const [autoNote, setAutoNote] = useState('');
  const [isSingleMode, setIsSingleMode] = useState(false);

  // Helper to get formatted YYYY-MM-DD
  const formatDateStr = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Helper to compute month range
  const getMonthRange = (year: number, monthIndex: number) => {
    const start = new Date(year, monthIndex, 1);
    const end = new Date(year, monthIndex + 1, 0); // Last day of month
    return {
      startStr: formatDateStr(start),
      endStr: formatDateStr(end),
      monthName: MONTH_NAMES[monthIndex],
      year
    };
  };

  // Helper to find closest month with invoices
  const findClosestMonth = (allList: InvoicePrintData[]) => {
    if (!allList || allList.length === 0) {
      const now = new Date();
      return getMonthRange(now.getFullYear(), now.getMonth());
    }

    const validDates = allList
      .map(inv => (inv.created_at || inv.issue_date || '').slice(0, 10))
      .filter(Boolean)
      .sort()
      .reverse();

    if (validDates.length === 0) {
      const now = new Date();
      return getMonthRange(now.getFullYear(), now.getMonth());
    }

    const latest = new Date(validDates[0]);
    return getMonthRange(latest.getFullYear(), latest.getMonth());
  };

  // Initialize or reset filters whenever modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (initialSingleInvoice) {
      setIsSingleMode(true);
      return;
    }

    setIsSingleMode(false);
    const now = new Date();
    const currentY = now.getFullYear();
    const currentM = now.getMonth();

    // Check if there are any invoices in current month
    const hasCurrentMonthInvoices = invoices.some(inv => {
      const dStr = (inv.created_at || inv.issue_date || '').slice(0, 10);
      if (!dStr) return false;
      const d = new Date(dStr);
      return d.getFullYear() === currentY && d.getMonth() === currentM;
    });

    if (hasCurrentMonthInvoices) {
      const range = getMonthRange(currentY, currentM);
      setStartDate(range.startStr);
      setEndDate(range.endStr);
      setActivePreset('current_month');
      setAutoNote(`تم تحديد فواتير الشهر الحالي تلقائياً (${range.monthName} ${range.year})`);
    } else {
      const closest = findClosestMonth(invoices);
      setStartDate(closest.startStr);
      setEndDate(closest.endStr);
      setActivePreset('closest_month');
      setAutoNote(`لم توجد فواتير للشهر الحالي، تم جلب فواتير شهر (${closest.monthName} ${closest.year}) تلقائياً`);
    }
    setStatusFilter('All');
  }, [isOpen, invoices, initialSingleInvoice]);

  // Presets Handlers
  const handleSetCurrentMonth = () => {
    const now = new Date();
    const range = getMonthRange(now.getFullYear(), now.getMonth());
    setStartDate(range.startStr);
    setEndDate(range.endStr);
    setActivePreset('current_month');
    setAutoNote(`عرض فواتير الشهر الحالي (${range.monthName} ${range.year})`);
  };

  const handleSetClosestMonth = () => {
    const closest = findClosestMonth(invoices);
    setStartDate(closest.startStr);
    setEndDate(closest.endStr);
    setActivePreset('closest_month');
    setAutoNote(`عرض فواتير أقرب شهر به بيانات (${closest.monthName} ${closest.year})`);
  };

  const handleSetLast30Days = () => {
    const now = new Date();
    const past = new Date();
    past.setDate(past.getDate() - 30);
    setStartDate(formatDateStr(past));
    setEndDate(formatDateStr(now));
    setActivePreset('last_30');
    setAutoNote('عرض فواتير آخر 30 يوماً');
  };

  const handleSetAll = () => {
    setStartDate('');
    setEndDate('');
    setActivePreset('all');
    setAutoNote('عرض جميع الفواتير المسجلة دون تقييد بالتاريخ');
  };

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    if (isSingleMode && initialSingleInvoice) {
      return [initialSingleInvoice];
    }

    return invoices.filter(inv => {
      // Status filter
      if (statusFilter !== 'All' && inv.status !== statusFilter) {
        return false;
      }

      // Date filter based on created_at or issue_date
      const dateStr = (inv.created_at || inv.issue_date || '').slice(0, 10);
      if (dateStr) {
        if (startDate && dateStr < startDate) return false;
        if (endDate && dateStr > endDate) return false;
      }

      return true;
    });
  }, [invoices, isSingleMode, initialSingleInvoice, statusFilter, startDate, endDate]);

  const totalFilteredCount = filteredInvoices.length;
  const totalFilteredAmount = filteredInvoices.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  const approxA4Pages = Math.ceil(totalFilteredCount / 3);

  const handlePrint = () => {
    if (filteredInvoices.length === 0) {
      toast.warning('لا توجد فواتير مطابقة للخيارات المحددة للطباعة');
      return;
    }
    printWaterBillsViaIframe(filteredInvoices, settings);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto print:p-0 print:static print:z-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs transition-opacity print:hidden"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div 
        className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl overflow-hidden flex flex-col max-h-[96vh] z-10 print:max-h-none print:shadow-none print:border-none print:w-full print:max-w-none print:rounded-none animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-100 bg-slate-50/90 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100 shadow-sm shrink-0">
              <Printer size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 font-display">
                  {title}
                </h3>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                  {totalFilteredCount} فاتورة
                </span>
                {approxA4Pages > 0 && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    تقريباً {approxA4Pages} {approxA4Pages > 1 ? 'صفحات A4' : 'صفحة A4'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                نموذج مضغوط بطول 9 سم (يتسع لـ 3 فواتير في ورقة A4 واحدة لتوفير الورق)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSingleMode && (
              <button
                onClick={() => setIsSingleMode(false)}
                className="text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 px-3 py-2 rounded-xl border border-sky-200 transition-all"
              >
                عرض وطباعة جميع الفواتير بالفلاتر
              </button>
            )}

            <button
              onClick={handlePrint}
              disabled={totalFilteredCount === 0}
              className={`inline-flex items-center gap-2 font-bold text-xs px-5 py-2.5 rounded-xl shadow-md transition-all active:scale-95 ${
                totalFilteredCount > 0
                  ? 'bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white shadow-indigo-600/20'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Printer size={16} />
              <span>إرسال للطباعة ({totalFilteredCount})</span>
            </button>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              title="إغلاق"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Filter Controls Bar (shown when not in single mode) */}
        {!isSingleMode && (
          <div className="p-4 bg-white border-b border-slate-200/80 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                  <Filter size={13} /> حالة الفاتورة:
                </span>
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  {(['All', 'Unpaid', 'Paid', 'Partial'] as const).map(st => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                        statusFilter === st
                          ? 'bg-white text-blue-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {st === 'All' ? 'الكل' : st === 'Unpaid' ? 'غير مسددة' : st === 'Paid' ? 'مسددة' : 'سداد جزئي'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200/60">
                <span className="text-[11px] font-bold text-slate-400 px-1.5">الفترة:</span>
                <button
                  onClick={handleSetCurrentMonth}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    activePreset === 'current_month'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  الشهر الحالي
                </button>
                <button
                  onClick={handleSetClosestMonth}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    activePreset === 'closest_month'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  أقرب شهر به بيانات
                </button>
                <button
                  onClick={handleSetLast30Days}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    activePreset === 'last_30'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  آخر 30 يوم
                </button>
                <button
                  onClick={handleSetAll}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    activePreset === 'all'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  الكل
                </button>
              </div>

              {/* Exact Date Range Inputs */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-xs">
                  <span className="font-bold text-slate-500">من:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex items-center gap-1 text-xs">
                  <span className="font-bold text-slate-500">إلى:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Note & Statistics summary bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="flex items-center gap-2 text-slate-600">
                <Sparkles size={14} className="text-amber-500 shrink-0" />
                <span className="font-medium text-slate-700">{autoNote}</span>
              </div>
              <div className="flex items-center gap-3  font-bold text-slate-800">
                <span>المبلغ الإجمالي: <strong className="text-blue-700 font-sans font-medium text-sm">{totalFilteredAmount}</strong> ريال</span>
              </div>
            </div>
          </div>
        )}

        {/* Tip Banner */}
        <div className="px-6 py-2 bg-blue-50/60 border-b border-blue-100 flex items-center justify-between text-xs text-blue-900 print:hidden">
          <div className="flex items-center gap-2">
            <FileCheck size={15} className="text-blue-600 shrink-0" />
            <span>
              طباعة منظمة بمقاس 9 سم بدون فراغات زائدة - جاهزة للحفظ كـ PDF أو إرسالها إلى الطابعة مباشرة.
            </span>
          </div>
          <span className="font-bold text-blue-800">
            {totalFilteredCount} فاتورة جاهزة
          </span>
        </div>

        {/* Printable Preview Area */}
        <div className="p-4 overflow-y-auto flex-1 bg-slate-100 print:p-0 print:bg-white print:overflow-visible">
          {totalFilteredCount === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center my-6 max-w-md mx-auto">
              <AlertCircle size={36} className="mx-auto text-amber-500 mb-3" />
              <h4 className="font-bold text-slate-800 text-sm mb-1">لا توجد فواتير مطابقة لخيارات الفلترة</h4>
              <p className="text-xs text-slate-500 mb-4">
                لم يتم العثور على أي فاتورة خلال الفترة المحددة ({startDate || 'البداية'} إلى {endDate || 'اليوم'}) للحالة المختارة.
              </p>
              <button
                onClick={handleSetAll}
                className="text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 px-4 py-2 rounded-xl transition-all"
              >
                إلغاء قيود الفترة وعرض جميع الفواتير
              </button>
            </div>
          ) : (
            <WaterBillPrint invoices={filteredInvoices} settings={settings || undefined} />
          )}
        </div>
      </div>
    </div>
  );
};
