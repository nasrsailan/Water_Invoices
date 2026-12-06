import { Calendar, ChevronDown, LogOut } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';

export default function Header() {
  const [currentDate, setCurrentDate] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const { data: settings } = useQuery({
    queryKey: ['system-settings'],
    queryFn: () => api.get('billing/settings/').then(res => res.data),
  });

  const companyName = settings?.company_name || localStorage.getItem('company_name') || 'الإدارة العامة لتوزيع وفوترة المياه';

  const roleLabels: Record<string, string> = {
    Admin: 'مدير النظام',
    Collector: 'محصل مالي',
    Reader: 'قارئ عدادات',
    Accountant: 'محاسب',
  };

  const displayName = user?.full_name || user?.username || 'مستخدم';
  const displayRole = roleLabels[user?.role || ''] || 'مستخدم';
  const initials = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    const options: Intl.DateTimeFormatOptions = { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    };
    setCurrentDate(new Date().toLocaleDateString('ar-EG-u-ca-gregory', options));
  }, []);

  // Close menu on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-10 shrink-0">
      {/* Left side (in RTL: Right) - Page Context & Breadcrumb */}
      <div className="flex items-center space-x-3 space-x-reverse">
        <div className="hidden font-medium sm:flex items-center gap-1.5 text-xs text-slate-900  bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
          <Calendar size={13} className="text-sky-600" />
          <span>{currentDate || 'التقويم المعتمد'}</span>
        </div>
        <div className="h-4 w-px bg-slate-200 hidden sm:block"></div>
        <div>
          <h2 className="text-[16px] font-bold text-slate-800">
            {companyName}
          </h2>
          <p className="text-[10px] text-slate-400">الفرع الرئيسي • الدورة المالية الحالية </p>
        </div>
      </div>

      {/* Right side (in RTL: Left) - Actions & Profile */}
      <div className="flex items-center gap-3">
        {/* User Profile Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 py-1 px-2.5 rounded-md border border-slate-200 transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
              {initials}
            </div>
            <div className="text-right hidden sm:block">
              <span className="text-xs font-semibold text-slate-700 block leading-tight">{displayName}</span>
              <span className="text-[10px] text-slate-400 block leading-tight">{displayRole}</span>
            </div>
            <ChevronDown size={12} className="text-slate-400" />
          </button>

          {/* Dropdown Menu */}
          {menuOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-48 bg-white rounded-lg shadow-lg shadow-slate-200/60 border border-slate-200 py-1 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-3 py-2 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-800">{displayName}</p>
                <p className="text-[10px] text-slate-400">{user?.email || user?.username}</p>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <LogOut size={14} />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
