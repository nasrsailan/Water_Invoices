import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Modal } from '../ui/Modal';
import { useEffect } from 'react';
import { UserCheck, Check, Loader2 } from 'lucide-react';
import { toast } from '../ui/Toast';
import type { User, UserRole } from '../../types';
import { getApiErrorMessage } from '../../utils/apiError';

interface UserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: User | null;
}

interface UserFormData {
  username: string;
  first_name?: string;
  last_name?: string;
  en_name?: string;
  email?: string;
  phone?: string;
  civil_id?: string;
  address?: string;
  role: UserRole;
  password?: string;
}

export function UserFormModal({ isOpen, onClose, user }: UserFormModalProps) {
  const { register, handleSubmit, reset, setValue } = useForm<UserFormData>();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (user) {
      setValue('username', user.username || '');
      setValue('first_name', user.first_name || '');
      setValue('last_name', user.last_name || '');
      setValue('en_name', user.en_name || '');
      setValue('email', user.email || '');
      setValue('phone', user.phone || '');
      setValue('civil_id', user.civil_id || '');
      setValue('address', user.address || '');
      setValue('role', user.role || 'Collector');
      setValue('password', '');
    } else {
      reset({
        username: '',
        first_name: '',
        last_name: '',
        en_name: '',
        email: '',
        phone: '',
        civil_id: '',
        address: '',
        role: 'Collector',
        password: '',
      });
    }
  }, [user, setValue, reset, isOpen]);

  const mutation = useMutation({
    mutationFn: (data: UserFormData) => {
      const payload = { ...data };
      // Don't send empty password when editing
      if (user && !payload.password) {
        delete payload.password;
      }
      if (user && user.id) {
        return api.put(`customers/users/${user.id}/`, payload);
      }
      return api.post('customers/users/', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-list'] });
      toast.success(user ? 'تم تحديث بيانات المستخدم بنجاح' : 'تم إضافة المستخدم الجديد بنجاح');
      reset();
      onClose();
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء حفظ بيانات المستخدم'));
    }
  });

  const onSubmit = (data: UserFormData) => {
    mutation.mutate(data);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={user ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد للنظام'}
      subtitle="إدارة حسابات العاملين والصلاحيات (مدير، محصل، قارئ، محاسب)"
      icon={<UserCheck size={20} className="text-blue-600" />}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-right">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* First Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              الاسم الأول <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              // placeholder="مثال: أحمد"
              {...register('first_name')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>

          {/* Last Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
             اللقب <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              // placeholder="مثال: المحمدي"
              {...register('last_name')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>

          {/* English Name */}
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              الاسم باللغة الإنجليزية
            </label>
            <input
              type="text"
              // placeholder="English Name"
              dir="ltr"
              {...register('en_name')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>

          {/* Username */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              اسم المستخدم  <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              // placeholder="username"
              dir="ltr"
              {...register('username', { required: true })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              كلمة المرور {user ? <span className="text-slate-400 font-normal">(اتركها فارغة للإبقاء عليها)</span> : <span className="text-rose-500">*</span>}
            </label>
            <input
              type="password"
              // placeholder={user ? '••••••••' : 'كلمة المرور'}
              dir="ltr"
              {...register('password', { required: !user })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>

          {/* Role */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              الدور والصلاحية <span className="text-rose-500">*</span>
            </label>
            <select
              {...register('role', { required: true })}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            >
              <option value="Admin">مدير النظام (كامل الصلاحيات)</option>
              <option value="Collector">محصل مالي (قبض وسداد)</option>
              <option value="Reader">قارئ عدادات (تسجيل القراءات)</option>
              <option value="Accountant">محاسب مالي (التقارير والموازنة)</option>
            </select>
          </div>

          {/* Civel ID */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              رقم الهوية الوطنية
            </label>
            <input
              type="text"
              // placeholder="رقم الهوية الوطنية أو الإقامة"
              {...register('civil_id')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              رقم الهاتف
            </label>
            <input
              type="text"
              // placeholder="05XXXXXXXX"
              dir="ltr"
              {...register('phone')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
            />
          </div>

          {/* Email */}
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              // placeholder="user@example.com"
              dir="ltr"
              {...register('email')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>

          {/* Address */}
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              العنوان وموقع السكن
            </label>
            <textarea
              rows={2}
              // placeholder="المدينة، الحي، الشارع..."
              {...register('address')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors resize-none"
            />
          </div>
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
            <span>{user ? 'حفظ التعديلات' : 'إنشاء المستخدم'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
