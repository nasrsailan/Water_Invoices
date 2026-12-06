import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  Droplets, 
  ClipboardList, 
  FileText, 
  CreditCard,
  Settings,
  Map,
  MapPin,
  Wallet,
  Wrench,
  UserCheck
} from 'lucide-react';

export default function Sidebar() {
  const navigationSections = [
    {
      title: 'نظرة عامة',
      items: [
        { name: 'لوحة القيادة', path: '/', icon: LayoutDashboard },
      ]
    },
    {
      title: 'المشتركون والمناطق الادارية',
      items: [
        { name: 'إدارة المشتركين', path: '/customers', icon: Users },
        { name: 'المناطق الإدارية', path: '/regions', icon: Map },
        { name: 'الأحياء السكنية', path: '/districts', icon: MapPin },
      ]
    },
    {
      title: 'الشبكة والفواتير',
      items: [
        { name: 'شبكة العدادات', path: '/meters', icon: Droplets },
        { name: 'سجل القراءات', path: '/readings', icon: ClipboardList },
        { name: 'الفواتير والرسوم', path: '/invoices', icon: FileText },
      ]
    },
    {
      title: 'المالية',
      items: [
        { name: 'المدفوعات والتحصيل', path: '/payments', icon: CreditCard },
        { name: 'حسابات المشتركين', path: '/accounts', icon: Wallet },
      ]
    },
    {
      title: 'المنظومة',
      items: [
        { name: 'المستخدمين والصلاحيات', path: '/users', icon: UserCheck },
        { name: 'الإعدادات والتعريفات', path: '/settings', icon: Settings },
        { name: 'الخدمات الإضافية', path: '/services', icon: Wrench },
      ]
    }
  ];

  return (
    <aside className="w-64 bg-white text-slate-700 border-l border-slate-200 h-screen max-h-screen flex flex-col shrink-0 select-none overflow-hidden">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-200 flex flex-col items-center text-center shrink-0 bg-slate-50/50">
        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 mb-2 shadow-xs">
          <Droplets className="w-6 h-6 text-blue-600" />
        </div>
        <h1 className="text-sm font-bold text-slate-800">
          سُقـيـا | مياه المنظومة
        </h1>
        <div className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
          <span>دورة 2026-2027 م</span>
          <span>•</span>
          <span>1447 هـ</span>
        </div>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 py-3 px-3 space-y-4 overflow-y-auto">
        {navigationSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            <div className="px-3 text-[12px] font-semibold text-slate-400 tracking-wider uppercase mb-1">
              {section.title}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const IconComponent = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      `group flex items-center justify-between px-3 py-2 rounded-md text-[13px] text-slate-900 font-medium transition-all duration-150 ${
                        isActive
                          ? 'bg-blue-100/80 text-blue-700 font-bold border border-blue-200/50'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`
                    }
                  >
                    <span className="truncate">{item.name}</span>
                    <IconComponent size={16} className="shrink-0 text-slate-500 group-hover:text-slate-600 group-[.font-bold]:text-blue-600" />
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/50 shrink-0">
        <div className="flex items-center justify-between px-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            المنظومة متصلة
          </span>
          <span className="font-mono text-slate-400">v1.2.0</span>
        </div>
      </div>
    </aside>
  );
}
