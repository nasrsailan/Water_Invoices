import { useEffect } from 'react';
import { 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle, 
  Info, 
  X, 
  Trash2, 
  HelpCircle 
} from 'lucide-react';
import { create } from 'zustand';

// --- Toast Types & Store ---
export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  title?: string;
  duration?: number;
}

interface ToastStore {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (toast) => {
    const id = Math.random().toString(36).substring(2, 9);
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id }]
    }));
  },
  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    }));
  },
}));

// Helper functions for easy calling from anywhere
export const toast = {
  success: (message: string, title?: string, duration = 4000) => {
    useToastStore.getState().addToast({ type: 'success', message, title, duration });
  },
  error: (message: string, title?: string, duration = 5000) => {
    useToastStore.getState().addToast({ type: 'error', message, title, duration });
  },
  warning: (message: string, title?: string, duration = 4000) => {
    useToastStore.getState().addToast({ type: 'warning', message, title, duration });
  },
  info: (message: string, title?: string, duration = 4000) => {
    useToastStore.getState().addToast({ type: 'info', message, title, duration });
  },
};

// --- Confirm Dialog Store ---
export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
}

interface ConfirmState extends ConfirmOptions {
  isOpen: boolean;
  resolve?: (value: boolean) => void;
}

interface ConfirmStore {
  state: ConfirmState;
  open: (options: ConfirmOptions) => Promise<boolean>;
  close: (result: boolean) => void;
}

export const useConfirmStore = create<ConfirmStore>((set, get) => ({
  state: {
    isOpen: false,
    message: '',
  },
  open: (options) => {
    return new Promise<boolean>((resolve) => {
      set({
        state: {
          ...options,
          isOpen: true,
          resolve,
        }
      });
    });
  },
  close: (result: boolean) => {
    const { resolve } = get().state;
    if (resolve) resolve(result);
    set({
      state: {
        isOpen: false,
        message: '',
      }
    });
  },
}));

export const confirmDialog = (options: ConfirmOptions | string): Promise<boolean> => {
  if (typeof options === 'string') {
    return useConfirmStore.getState().open({
      title: 'تأكيد الإجراء',
      message: options,
      type: 'danger'
    });
  }
  return useConfirmStore.getState().open(options);
};

// --- Single Toast Component with Auto-Dismiss ---
function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  useEffect(() => {
    if (item.duration && item.duration > 0) {
      const timer = setTimeout(() => {
        onDismiss();
      }, item.duration);
      return () => clearTimeout(timer);
    }
  }, [item, onDismiss]);

  const config = {
    success: {
      border: 'border-emerald-200 bg-white shadow-emerald-500/10',
      iconBg: 'bg-emerald-50 text-emerald-600',
      icon: <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />,
      titleColor: 'text-emerald-950',
      defaultTitle: 'تمت العملية بنجاح'
    },
    error: {
      border: 'border-rose-200 bg-white shadow-rose-500/10',
      iconBg: 'bg-rose-50 text-rose-600',
      icon: <AlertCircle size={18} className="text-rose-600 shrink-0" />,
      titleColor: 'text-rose-950',
      defaultTitle: 'حدث خطأ'
    },
    warning: {
      border: 'border-amber-200 bg-white shadow-amber-500/10',
      iconBg: 'bg-amber-50 text-amber-600',
      icon: <AlertTriangle size={18} className="text-amber-600 shrink-0" />,
      titleColor: 'text-amber-950',
      defaultTitle: 'تنبيه'
    },
    info: {
      border: 'border-sky-200 bg-white shadow-sky-500/10',
      iconBg: 'bg-sky-50 text-sky-600',
      icon: <Info size={18} className="text-sky-600 shrink-0" />,
      titleColor: 'text-sky-950',
      defaultTitle: 'معلومات'
    },
  }[item.type];

  return (
    <div 
      className={`flex items-start gap-3 p-3.5 rounded-xl border shadow-xl transition-all duration-300 pointer-events-auto min-w-[300px] max-w-md ${config.border} animate-in fade-in slide-in-from-top-3`}
      dir="rtl"
    >
      <div className={`p-1.5 rounded-lg ${config.iconBg} mt-0.5`}>
        {config.icon}
      </div>

      <div className="flex-1 text-right pt-0.5">
        <h4 className={`text-xs font-bold ${config.titleColor}`}>
          {item.title || config.defaultTitle}
        </h4>
        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed font-medium">
          {item.message}
        </p>
      </div>

      <button 
        onClick={onDismiss}
        className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
        title="إغلاق الإشعار"
      >
        <X size={14} />
      </button>
    </div>
  );
}

// --- Confirm Dialog Modal Component ---
export function ConfirmDialogContainer() {
  const { state, close } = useConfirmStore();

  if (!state.isOpen) return null;

  const isDanger = state.type === 'danger' || !state.type;
  const isWarning = state.type === 'warning';

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4" dir="rtl">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" 
        onClick={() => close(false)} 
      />

      {/* Dialog */}
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 z-10 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            isDanger ? 'bg-rose-50 text-rose-600 border border-rose-100' :
            isWarning ? 'bg-amber-50 text-amber-600 border border-amber-100' :
            'bg-sky-50 text-sky-600 border border-sky-100'
          }`}>
            {isDanger ? <Trash2 size={22} /> : isWarning ? <AlertTriangle size={22} /> : <HelpCircle size={22} />}
          </div>

          <div className="flex-1 text-right pt-1">
            <h3 className="text-base font-bold text-slate-900">
              {state.title || (isDanger ? 'تأكيد الحذف' : 'تأكيد الإجراء')}
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              {state.message}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => close(false)}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            {state.cancelText || 'إلغاء'}
          </button>
          
          <button
            type="button"
            onClick={() => close(true)}
            className={`px-5 py-2 text-xs font-bold text-white rounded-lg transition-colors shadow-sm cursor-pointer ${
              isDanger 
                ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20' 
                : isWarning 
                ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                : 'bg-sky-600 hover:bg-sky-700 shadow-sky-600/20'
            }`}
          >
            {state.confirmText || (isDanger ? 'نعم، حذف' : 'تأكيد')}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Main Global Toast & Confirm Container ---
export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  return (
    <>
      {/* Toast Notification Container in top-left or top-center (optimal for RTL) */}
      <div 
        className="fixed top-5 left-5 z-[99998] flex flex-col gap-2.5 pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <ToastCard 
            key={item.id} 
            item={item} 
            onDismiss={() => removeToast(item.id)} 
          />
        ))}
      </div>

      {/* Global Confirm Modal */}
      <ConfirmDialogContainer />
    </>
  );
}
