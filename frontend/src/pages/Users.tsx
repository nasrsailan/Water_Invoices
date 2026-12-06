import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Search, 
  Filter, 
  ShieldCheck, 
  Phone, 
  // Mail,
  UserCheck,
  Eye
} from 'lucide-react';
import { useState } from 'react';
import { UserFormModal } from '../components/forms/UserFormModal';
import { Modal } from '../components/ui/Modal';
import { toast, confirmDialog } from '../components/ui/Toast';
import type { User, UserRole } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Users() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [detailsUser, setDetailsUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | UserRole>('All');
  const [currentPage, setCurrentPage] = useState(1);

  const queryClient = useQueryClient();

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ['users-list'],
    queryFn: () => api.get('customers/users/').then(res => res.data.results || res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`customers/users/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-list'] });
      toast.success('تم حذف المستخدم بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'تعذر حذف المستخدم'));
    }
  });

  const handleAdd = () => {
    setSelectedUser(null);
    setIsModalOpen(true);
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number, username: string) => {
    const ok = await confirmDialog({
      title: 'تأكيد حذف المستخدم',
      message: `هل أنت متأكد من رغبتك في حذف المستخدم "@${username}"؟`,
      confirmText: 'نعم، حذف المستخدم',
      cancelText: 'إلغاء',
      type: 'danger'
    });
    if (ok) {
      deleteMutation.mutate(id);
    }
  };

  const filteredUsers = users?.filter((u: User) => {
    const matchesSearch = 
      u.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.en_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.phone?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRole = roleFilter === 'All' ? true : u.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const totalFilteredCount = filteredUsers?.length || 0;
  const paginatedUsers = filteredUsers?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];
  const totalCount = users?.length || 0;

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'Admin':
        return { label: 'مدير النظام', color: 'bg-rose-50 text-rose-700 border-rose-200' };
      case 'Collector':
        return { label: 'محصل مالي', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'Reader':
        return { label: 'قارئ عدادات', color: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'Accountant':
        return { label: 'محاسب مالي', color: 'bg-amber-50 text-amber-700 border-amber-200' };
      default:
        return { label: role || 'مستخدم', color: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-800">
              إدارة المستخدمين والصلاحيات
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {totalCount} مستخدم مسجل
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            إدارة حسابات موظفي المنظومة، المحصلين، قراء العدادات، المحاسبين والمديرين
          </p>
        </div>

        <button 
          onClick={handleAdd}
          className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-colors"
        >
          <Plus size={16} />
          <span>إضافة مستخدم جديد</span>
        </button>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث باسم المستخدم، الاسم الكامل، أو الهاتف..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Role filter tabs */}
        <div className="flex items-center gap-2 self-stretch md:self-auto">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
            <Filter size={12} /> الدور:
          </span>
          <div className="flex bg-slate-100 p-0.5 rounded-lg flex-wrap">
            {([
              { key: 'All', label: 'الكل' },
              { key: 'Admin', label: 'المديرين' },
              { key: 'Collector', label: 'المحصلين' },
              { key: 'Reader', label: 'القراء' },
              { key: 'Accountant', label: 'المحاسبين' },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setRoleFilter(tab.key)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                  roleFilter === tab.key
                    ? 'bg-white text-slate-800 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="bg-white p-10 rounded-lg border border-slate-200 text-center">
          <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-sky-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل سجلات المستخدمين...</p>
        </div>
      ) : !filteredUsers || filteredUsers.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا يوجد مستخدمون مطابقون"
            description="لم يتم العثور على أي حساب يطابق معايير البحث أو الدور الوظيفي المحدد."
            action={
              <button 
                onClick={handleAdd}
                className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
              >
                <Plus size={14} /> إضافة مستخدم جديد
              </button>
            }
          />
        </div>
      ) : (
        <>
          <Table headers={['#', 'اسم المستخدم',  'رقم الهاتف', ' العنوان','الدور الوظيفي',  'الإجراءات']}>
            {paginatedUsers.map((u: User, idx: number) => {
              const roleInfo = getRoleBadge(u.role);
              return (
                <TableRow key={u.id}>
                  <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
                  
                  {/* Name */}
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200 shrink-0 font-bold text-xs">
                        <UserCheck size={16} />
                      </div>
                      <div>
                        <div className="font-medium text-slate-900 text-[13px]">
                          {u.full_name || u.username}
                        </div>
                        {u.en_name && (
                          <div className="text-[10px] text-slate-500 font-sans text-left" dir="ltr">
                            {u.en_name}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  {/* Username */}
                  {/* <TableCell>
                    <span className="font-sans text-[13px] bg-slate-100 text-slate-800 px-2 py-0.5 rounded font-medium" dir="ltr">
                      {u.username}
                    </span>
                  </TableCell> */}

                  {/* Phone */}
                  <TableCell>
                    <span className="inline-flex items-center gap-1 text-[13px] text-slate-900 font-sans font-medium" dir="ltr">
                      <Phone size={11} className="text-slate-600" />
                      {u.phone || ' '}
                    </span>
                  </TableCell>

                  {/* Address */}
                  <TableCell>
                    <span className="font-sans text-[13px] text-slate-900 font-medium">
                      {u.address || '-'}
                    </span>
                  </TableCell>

                  {/* Role */}
                  <TableCell>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium rounded border ${roleInfo.color}`}>
                      <ShieldCheck size={12} />
                      <span>{roleInfo.label}</span>
                    </span>
                  </TableCell>

                  {/* Email */}
                  {/* <TableCell>
                    {u.email ? (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-600 font-mono" dir="ltr">
                        <Mail size={11} className="text-slate-400" />
                        {u.email}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-xs">-</span>
                    )}
                  </TableCell> */}

                  {/* Actions */}
                  <TableCell className="text-center">
                    <TableActionMenu
                      items={[
                        {
                          label: 'عرض تفاصيل المستخدم',
                          icon: <Eye size={14} className="text-sky-600" />,
                          onClick: () => setDetailsUser(u),
                        },
                        {
                          label: 'تعديل بيانات المستخدم',
                          icon: <Edit3 size={14} className="text-blue-600" />,
                          onClick: () => handleEdit(u),
                        },
                        {
                          label: 'حذف المستخدم',
                          icon: <Trash2 size={14} className="text-rose-600" />,
                          variant: 'danger',
                          onClick: () => handleDelete(u.id, u.username),
                        },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </Table>

          {totalFilteredCount > PAGE_SIZE && (
            <TablePagination
              currentPage={currentPage}
              totalItems={totalFilteredCount}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          )}
        </>
      )}

      {/* User Details Modal */}
      <Modal
        isOpen={!!detailsUser}
        onClose={() => setDetailsUser(null)}
        title="ملف بيانات المستخدم"
        subtitle={detailsUser?.full_name}
        icon={<Eye size={20} />}
        maxWidth="max-w-xl"
      >
        {detailsUser && (
          <div className="space-y-5 text-right font-sans">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-[13px] font-bold text-slate-900 block mb-0.5">الاسم الكامل</span>
                <span className="text-base font-bold text-slate-900">{detailsUser.full_name || detailsUser.username}</span>
                {detailsUser.en_name && (
                  <span className="text-[13px] text-slate-900 block font-sans" dir="ltr">{detailsUser.en_name}</span>
                )}
              </div>
              <div className="text-left">
                <span className="text-[13px] font-bold text-slate-900 block mb-1">الدور والصلاحية</span>
                {(() => {
                  const role = getRoleBadge(detailsUser.role);
                  return (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-md border ${role.color}`}>
                      <ShieldCheck size={13} />
                      <span>{role.label}</span>
                    </span>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900 block font-bold mb-1">اسم المستخدم </span>
                <span className="text-[13px] font-medium font-sans text-slate-800">{detailsUser.username}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900 block font-bold mb-1">رقم الهوية </span>
                <span className="text-[13px] font-sans font-medium text-slate-800">{detailsUser.civil_id || '-'}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900 block font-bold mb-1">رقم الهاتف</span>
                <span className="text-[13px] font-sans font-medium text-slate-800" dir="ltr">{detailsUser.phone || '-'}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900 block font-bold mb-1">البريد الإلكتروني</span>
                <span className="text-[13px] font-sans font-medium text-slate-800 truncate block" dir="ltr">{detailsUser.email || '-'}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[13px] text-slate-900  block mb-1 font-bold">العنوان وموقع السكن</span>
                <p className="text-[13px] text-slate-800 font-medium leading-relaxed">{detailsUser.address}</p>
              </div>
            </div>

            {/* {detailsUser.address && (
            )} */}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailsUser(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal */}
      <UserFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        user={selectedUser}
      />
    </div>
  );
}
