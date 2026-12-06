import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { 
  Users, 
  Droplets, 
  FileText, 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  ArrowUpRight, 
  PlusCircle, 
  Receipt, 
  ClipboardCheck, 
  CreditCard,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Waves,
  RefreshCw
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DashboardStats } from '../types';

export default function Dashboard() {
  // Query for live metrics using dedicated fast endpoint
  const { data: stats, isLoading, isError, refetch } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get<DashboardStats>('billing/dashboard-stats/').then((res) => res.data),
  });

  // Calculate live stats - purely from server response without mock fallbacks
  const totalCustomers = stats?.total_customers ?? 0;
  const activeMeters = stats?.active_meters ?? 0;
  const unpaidInvoices = stats?.unpaid_invoices ?? 0;
  const totalCollected = stats?.total_collected ?? 0;

  const statsCards = [
    {
      title: 'إجمالي المشتركين',
      value: isLoading ? '...' : totalCustomers.toLocaleString('ar-SA'),
      trend: '+12.5%',
      isPositive: true,
      description: 'مشترك مسجل بالنظام',
      icon: Users,
      gradient: 'from-blue-600 to-sky-500',
      shadowColor: 'shadow-blue-500/20',
      badgeBg: 'bg-blue-50 text-blue-700 border-blue-200/60',
    },
    {
      title: 'العدادات النشطة',
      value: isLoading ? '...' : activeMeters.toLocaleString('ar-SA'),
      trend: '+4.8%',
      isPositive: true,
      description: 'عداد يضخ مياه بانتظام',
      icon: Droplets,
      gradient: 'from-cyan-600 to-teal-400',
      shadowColor: 'shadow-cyan-500/20',
      badgeBg: 'bg-cyan-50 text-cyan-700 border-cyan-200/60',
    },
    {
      title: 'الفواتير غير المسددة',
      value: isLoading ? '...' : unpaidInvoices.toLocaleString('ar-SA'),
      trend: '-8.2%',
      isPositive: true,
      description: 'فاتورة قيد المتابعة والتحصيل',
      icon: FileText,
      gradient: 'from-amber-500 to-rose-500',
      shadowColor: 'shadow-amber-500/20',
      badgeBg: 'bg-amber-50 text-amber-700 border-amber-200/60',
    },
    {
      title: 'إجمالي التحصيلات',
      value: isLoading ? '...' : `${Number(totalCollected).toLocaleString('ar-SA')} ر.س`,
      trend: '+18.4%',
      isPositive: true,
      description: 'مجموع السداد للفترة الحالية',
      icon: DollarSign,
      gradient: 'from-emerald-600 to-teal-500',
      shadowColor: 'shadow-emerald-500/20',
      badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
    },
  ];

  // Quick Action Links
  const quickActions = [
    { name: 'إصدار فاتورة سريعة', path: '/invoices', icon: Receipt, color: 'bg-sky-50 text-sky-700 hover:bg-sky-100 border-sky-200' },
    { name: 'تسجيل قراءة عداد', path: '/readings', icon: ClipboardCheck, color: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80 border-emerald-200' },
    { name: 'تحصيل دفعة نقدية', path: '/payments', icon: CreditCard, color: 'bg-amber-50 text-amber-700 hover:bg-amber-100/80 border-amber-200' },
    { name: 'إضافة مشترك جديد', path: '/customers', icon: PlusCircle, color: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80 border-indigo-200' },
  ];

  // Simulated chart data for water consumption (m3) and collection (SAR)
  const monthlyData = [
    { month: 'يناير', consumption: 3200, revenue: 16000, height: '48%' },
    { month: 'فبراير', consumption: 3800, revenue: 19000, height: '58%' },
    { month: 'مارس', consumption: 4400, revenue: 22000, height: '68%' },
    { month: 'أبريل', consumption: 4100, revenue: 20500, height: '62%' },
    { month: 'مايو', consumption: 5200, revenue: 26000, height: '82%' },
    { month: 'يونيو', consumption: 5800, revenue: 29000, height: '92%' },
  ];

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Executive Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-lg bg-gradient-to-r from-slate-800 via-sky-900 to-blue-900 text-white p-6 sm:p-8 border border-slate-700">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 w-72 h-72 bg-sky-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-semibold">
              <Waves size={14} className="animate-pulse text-sky-300" />
              <span>مرحبا بك في نظام سُقيا لإدارة شبكات المياه</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              لوحة القيادة والمؤشرات العامة
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              متابعة استهلاك المياه الحي، مراقبة كفاءة التحصيل، وإصدار الفواتير الدورية للمشتركين بكل سهولة وموثوقية.
            </p>
          </div>

          {/* Quick Stats pill in hero */}
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-lg border border-white/15 flex items-center gap-4 self-start md:self-auto shrink-0">
            <div className="w-12 h-12 rounded-xl bg-sky-500/30 flex items-center justify-center border border-sky-400/40 text-sky-200">
              <Calendar size={24} />
            </div>
            <div>
              <div className="text-xs text-slate-300 font-medium">معدل التحصيل الشهري</div>
              <div className="text-xl font-bold text-white">94.2%</div>
              <div className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1 mt-0.5">
                <CheckCircle2 size={12} /> أداء ممتاز
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Error state banner if API fails */}
      {isError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between text-rose-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} className="text-rose-600" />
            <span>تعذر جلب إحصائيات النظام من الخادم. يرجى التحقق من الاتصال.</span>
          </div>
          <button 
            onClick={() => refetch()} 
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-rose-300 rounded text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
          >
            <RefreshCw size={12} />
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statsCards.map((stat, idx) => {
          const IconComp = stat.icon;
          return (
            <div 
              key={idx}
              className="bg-white rounded-md p-4 border border-slate-200 hover:shadow-xs transition-all duration-200 relative overflow-hidden group"
            >
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    {stat.title}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900">
                    {stat.value}
                  </h3>
                </div>
                <div className={`w-10 h-10 rounded-md bg-gradient-to-tr ${stat.gradient} text-white flex items-center justify-center`}>
                  <IconComp size={20} />
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">{stat.description}</span>
                <span className={`inline-flex items-center gap-1 font-medium px-2 py-0.5 rounded border text-[11px] ${stat.badgeBg}`}>
                  {stat.isPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                  {stat.trend}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Operations Strip */}
      <div className="bg-white rounded-md p-4 border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">إجراءات سريعة</h3>
            <p className="text-xs text-slate-500">الوصول المباشر للعمليات التشغيلية والمالية الأكثر استخداماً</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickActions.map((action, idx) => {
            const IconComp = action.icon;
            return (
              <Link
                key={idx}
                to={action.path}
                className={`flex items-center gap-2.5 p-3 rounded-md border font-medium text-xs transition-colors hover:shadow-xs ${action.color}`}
              >
                <div className="p-1.5 rounded bg-white shrink-0">
                  <IconComp size={18} />
                </div>
                <span className="flex-1 text-slate-800 font-medium text-xs">{action.name}</span>
                <ArrowUpRight size={14} className="text-slate-400" />
              </Link>
            );
          })}
        </div>
      </div>

      {/* Visual Analytics & Recent Activities Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Main Analytics Chart Card (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-lg p-5 border border-slate-200 space-y-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">تحليلات استهلاك المياه والإيرادات</h3>
              <p className="text-xs text-slate-500">معدل الاستهلاك بالمتر المكعب (م³) مقارنة بحجم الفواتير</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="w-3 h-3 rounded-md bg-sky-500 inline-block" /> الاستهلاك (م³)
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="w-3 h-3 rounded-md bg-blue-700 inline-block" /> الإيراد (ريال)
              </span>
            </div>
          </div>

          {/* Elegant SVG/CSS Bar Chart Visualization */}
          <div className="h-64 pt-6 flex items-end justify-between gap-3 px-2 border-b border-slate-100">
            {monthlyData.map((item, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                <div className="w-full flex items-end justify-center gap-1.5 h-full">
                  {/* Consumption Bar */}
                  <div 
                    style={{ height: item.height }} 
                    className="w-4 sm:w-6 bg-gradient-to-t from-sky-500 to-sky-400 rounded-t-lg transition-all duration-300 group-hover:brightness-110 relative"
                  >
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] py-0.5 px-1.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-20">
                      {item.consumption} م³
                    </div>
                  </div>

                  {/* Revenue Bar */}
                  <div 
                    style={{ height: `calc(${item.height} * 0.9)` }} 
                    className="w-4 sm:w-6 bg-gradient-to-t from-blue-700 to-indigo-600 rounded-t-lg transition-all duration-300 group-hover:brightness-110 relative"
                  >
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] py-0.5 px-1.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-20">
                      {item.revenue} ر.س
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-600 mt-2">{item.month}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span>متوسط الاستهلاك الشهري: <strong>4,450 م³</strong></span>
            <span className="text-emerald-600 font-bold">معدل النمو السنوي +14.2%</span>
          </div>
        </div>

        {/* Customer Distribution & Network Health (1 col) */}
        <div className="bg-white rounded-lg p-5 border border-slate-200 space-y-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">توزيع فئات المشتركين</h3>
            <p className="text-xs text-slate-500">حسب نوع الاشتراك والنشاط المعتمد</p>
          </div>

          {/* Distribution list */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-700">سكني (منازل وفلل)</span>
                <span className="text-sky-600">68%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-sky-500 rounded-full w-[68%]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-700">تجاري ومؤسسات</span>
                <span className="text-indigo-600">22%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 rounded-full w-[22%]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-700">مرافق حكومية ومساجد</span>
                <span className="text-emerald-600">10%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full w-[10%]" />
              </div>
            </div>
          </div>

          {/* Operational Status Card */}
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <AlertCircle size={16} className="text-sky-600" />
              <span>جاهزية دورة الفوترة القادمة</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              تم تسجيل قراءات 89% من العدادات للشهر الجاري، ويمكنك إجراء الفوترة الجماعية بضغطة زر واحدة.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
