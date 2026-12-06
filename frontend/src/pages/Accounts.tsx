import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Table, TableRow, TableCell, TableEmptyState, TableNumberCell, TablePagination, TableActionMenu, PAGE_SIZE } from '../components/ui/Table';
import { 
  Search, 
  Wallet, 
  TrendingUp, 
  TrendingDown, 
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  RefreshCw,
  Eye
} from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { toast, confirmDialog } from '../components/ui/Toast';
import { useNavigate } from 'react-router-dom';
import type { Customer } from '../types';
import { getApiErrorMessage } from '../utils/apiError';

export default function Accounts() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'All' | 'Credit' | 'Debit' | 'Zero'>('All');
  const [detailsAccount, setDetailsAccount] = useState<Customer | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const { data: customers, isLoading } = useQuery<Customer[]>({
    queryKey: ['customers-accounts'],
    queryFn: () => api.get('customers/').then((res) => res.data.results || res.data),
  });

  const queryClient = useQueryClient();

  const balanceMutation = useMutation({
    mutationFn: () => api.post('customers/accounts/balance-all/'),
    onSuccess: (res: { data?: { message?: string } }) => {
      queryClient.invalidateQueries({ queryKey: ['customers-accounts'] });
      toast.success(res.data?.message || 'تمت موازنة وتسوية الأرصدة بنجاح');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'حدث خطأ أثناء محاولة موازنة الأرصدة'));
    }
  });

  // Filter customers
  const filteredCustomers = customers?.filter((customer: Customer) => {
    const matchesSearch = 
      customer.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.civil_id?.includes(searchTerm) ||
      customer.phone?.includes(searchTerm);

    const balance = customer.account_balance || 0;
    const outstanding = customer.total_outstanding || 0;
    
    let matchesFilter = true;
    if (balanceFilter === 'Credit') matchesFilter = balance > 0;
    else if (balanceFilter === 'Debit') matchesFilter = outstanding > 0;
    else if (balanceFilter === 'Zero') matchesFilter = balance === 0 && outstanding === 0;

    return matchesSearch && matchesFilter;
  });

  const totalFilteredCount = filteredCustomers?.length || 0;
  const paginatedCustomers = filteredCustomers?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) || [];

  // Summary calculations
  const totalCustomers = customers?.length || 0;
  const totalCredit = customers?.reduce((sum: number, c: Customer) => sum + (c.account_balance || 0), 0) || 0;
  const totalDebit = customers?.reduce((sum: number, c: Customer) => sum + (c.total_outstanding || 0), 0) || 0;
  const creditCount = customers?.filter((c: Customer) => (c.account_balance || 0) > 0)?.length || 0;
  const debitCount = customers?.filter((c: Customer) => (c.total_outstanding || 0) > 0)?.length || 0;

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-slate-800">
              حسابات المشتركين
            </h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
              {totalCustomers} مشترك
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            كشف الأرصدة المالية للمشتركين: المبالغ المستحقة لهم والمبالغ المطلوبة منهم
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={async () => {
              const ok = await confirmDialog({
                title: 'موازنة وتسوية أرصدة المشتركين',
                message: 'هل أنت متأكد من رغبتك في تسديد الفواتير المتأخرة باستخدام الأرصدة الفائضة للمشتركين؟',
                confirmText: 'نعم، ابدأ الموازنة',
                cancelText: 'إلغاء',
                type: 'warning'
              });
              if (ok) {
                balanceMutation.mutate();
              }
            }}
            disabled={balanceMutation.isPending}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs px-3.5 py-2 rounded-md shadow-xs transition-all disabled:opacity-70 disabled:cursor-not-allowed"
          >
            <RefreshCw size={16} className={balanceMutation.isPending ? 'animate-spin' : ''} />
            <span>{balanceMutation.isPending ? 'جاري الموازنة...' : 'موازنة أرصدة العملاء'}</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Total Credit */}
        <div className="bg-white rounded-lg p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">إجمالي المبالغ للمشتركين</span>
              <h3 className="text-2xl font-black text-emerald-700 font-sans">{totalCredit}</h3>
            </div>
            <div className="w-11 h-11 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <TrendingUp size={22} />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 text-xs text-slate-400 font-medium">
            <span className="text-emerald-600  font-sans">{creditCount}</span> مشترك لديه رصيد فائض
          </div>
        </div>

        {/* Total Debit */}
        <div className="bg-white rounded-lg p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">إجمالي المبالغ على المشتركين</span>
              <h3 className="text-2xl font-black text-rose-700 font-sans">{totalDebit}</h3>
            </div>
            <div className="w-11 h-11 rounded-lg bg-gradient-to-tr from-rose-600 to-pink-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20 group-hover:scale-105 transition-transform">
              <TrendingDown size={22} />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 text-xs text-slate-400 font-medium">
            <span className="text-rose-600  font-sans">{debitCount}</span> مشترك عليه مديونية
          </div>
        </div>

        {/* Net Balance */}
        <div className="bg-white rounded-lg p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">صافي الأرصدة</span>
              <h3 className={`text-2xl font-black ${(totalCredit - totalDebit) >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {totalCredit - totalDebit}
              </h3>
            </div>
            <div className="w-11 h-11 rounded-lg bg-gradient-to-tr from-violet-600 to-indigo-500 text-white flex items-center justify-center shadow-lg shadow-violet-500/20 group-hover:scale-105 transition-transform">
              <Scale size={22} />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 text-xs text-slate-400 font-medium">
            الفرق بين مستحقات المشتركين ومديونياتهم
          </div>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="بحث بالاسم، رقم الهوية، أو الهاتف..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Balance filter tabs */}
        <div className="flex items-center gap-2 self-stretch md:self-auto">
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
            <Wallet size={14} /> الرصيد:
          </span>
          <div className="flex bg-slate-100 p-1 rounded-md">
            {([
              { label: 'الكل', value: 'All' },
              { label: 'له رصيد', value: 'Credit' },
              { label: 'عليه مديونية', value: 'Debit' },
              { label: 'متوازن', value: 'Zero' },
            ] as const).map((tab) => (
              <button
                key={tab.value}
                onClick={() => setBalanceFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  balanceFilter === tab.value
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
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
          <div className="inline-block animate-spin rounded-md h-8 w-8 border-4 border-violet-500 border-t-transparent" />
          <p className="text-xs text-slate-500 mt-2">جاري تحميل حسابات المشتركين...</p>
        </div>
      ) : !filteredCustomers || filteredCustomers.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <TableEmptyState
            title="لا توجد حسابات مطابقة"
            description="لم يتم العثور على أي مشترك يطابق معايير البحث أو التصفية."
          />
        </div>
      ) : (
        <>
        <Table headers={['#', 'المشترك', 'إجمالي الفواتير', 'إجمالي المدفوعات', 'له (فائض)', 'عليه (مديونية)', 'الحالة', 'الإجراءات']}>
          {paginatedCustomers.map((customer: Customer, idx: number) => {
            const credit = customer.account_balance || 0;
            const outstanding = customer.total_outstanding || 0;
            const totalPaid = customer.total_paid || 0;
            const totalInvoiced = customer.total_invoiced || 0;

            return (
              <TableRow key={customer.id}>
                <TableNumberCell index={(currentPage - 1) * PAGE_SIZE + idx + 1} />
                {/* Name & Avatar */}
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="text-[13px] font-medium text-slate-900">{customer.name}</div>
                    </div>
                  </div>
                </TableCell>

                {/* Civil ID */}
                {/* <TableCell className="font-mono text-slate-700 font-semibold">
                  {customer.civil_id || '-'}
                </TableCell> */}

                {/* Total Invoiced - computed from outstanding + paid */}
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                    {totalInvoiced}
                  </span>
                </TableCell>

                {/* Total Paid */}
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md bg-sky-50 text-sky-700 border border-sky-200 font-mono">
                    {totalPaid}
                  </span>
                </TableCell>

                {/* Credit (له) */}
                <TableCell>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md font-mono ${
                    credit > 0 
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                      : 'bg-slate-50 text-slate-400 border border-slate-200'
                  }`}>
                    <ArrowUpRight size={13} className={credit > 0 ? 'text-emerald-500' : 'text-slate-300'} />
                    {credit}
                  </span>
                </TableCell>

                {/* Debit (عليه) */}
                <TableCell>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md font-mono ${
                    outstanding > 0 
                      ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                      : 'bg-slate-50 text-slate-400 border border-slate-200'
                  }`}>
                    <ArrowDownRight size={13} className={outstanding > 0 ? 'text-rose-500' : 'text-slate-300'} />
                    {outstanding}
                  </span>
                </TableCell>

                {/* Status */}
                <TableCell>
                  {credit > 0 && outstanding === 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <TrendingUp size={12} className="text-emerald-500" />
                      دائن
                    </span>
                  ) : outstanding > 0 && credit === 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                      <TrendingDown size={12} className="text-rose-500" />
                      مدين
                    </span>
                  ) : credit > 0 && outstanding > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                      <Scale size={12} className="text-amber-500" />
                      دائن + مدين
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md bg-slate-50 text-slate-500 border border-slate-200">
                      <Users size={12} className="text-slate-400" />
                      متوازن
                    </span>
                  )}
                </TableCell>

                {/* Actions */}
                <TableCell className="text-center">
                  <TableActionMenu
                    items={[
                      {
                        label: 'عرض كشف الحساب',
                        icon: <Eye size={14} className="text-sky-600" />,
                        onClick: () => setDetailsAccount(customer),
                      },
                      {
                        label: 'سجل فواتير المشترك',
                        icon: <TrendingDown size={14} className="text-rose-600" />,
                        onClick: () => navigate(`/invoices?search=${encodeURIComponent(customer.name)}`),
                      },
                      {
                        label: 'سجل سندات المشترك',
                        icon: <TrendingUp size={14} className="text-emerald-600" />,
                        onClick: () => navigate(`/payments?search=${encodeURIComponent(customer.name)}`),
                      },
                    ]}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </Table>
        <TablePagination
          currentPage={currentPage}
          totalItems={totalFilteredCount}
          onPageChange={(page) => setCurrentPage(page)}
        />
        </>
      )}

      {/* Account Details Modal */}
      <Modal
        isOpen={!!detailsAccount}
        onClose={() => setDetailsAccount(null)}
        title="كشف حساب المشترك"
        subtitle={`المشترك: ${detailsAccount?.name || ''}`}
        icon={<Eye size={20} className="text-violet-600" />}
        maxWidth="max-w-2xl"
      >
        {detailsAccount && (
          <div className="space-y-5 text-right font-sans">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 block mb-0.5">اسم المشترك</span>
                <span className="text-base font-bold text-slate-900">{detailsAccount.name}</span>
                <span className="text-xs text-slate-500 block mt-0.5 font-mono">{detailsAccount.phone || 'بدون هاتف'}</span>
              </div>
              <div className="text-left">
                <span className="text-xs text-slate-500 block mb-0.5">الرصيد الفائض الحالي (له)</span>
                <span className="text-base font-bold text-emerald-600">
                  {Number(detailsAccount.account_balance || 0).toLocaleString('ar-SA')} <span className="text-xs font-normal">ريال</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-500 block mb-1">رقم الهوية الوطنية</span>
                <span className="text-xs font-mono font-bold text-slate-800">{detailsAccount.civil_id || '-'}</span>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-500 block mb-1">الحي / المنطقة</span>
                <span className="text-xs font-bold text-slate-800">{detailsAccount.district_name || '-'}</span>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-500 block mb-1">المركز المالي</span>
                <div>
                  {(detailsAccount.account_balance || 0) > 0 && (detailsAccount.total_outstanding || 0) === 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      دائن (له فائض)
                    </span>
                  ) : (detailsAccount.total_outstanding || 0) > 0 && (detailsAccount.account_balance || 0) === 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                      مدين (عليه مستحقات)
                    </span>
                  ) : (detailsAccount.account_balance || 0) > 0 && (detailsAccount.total_outstanding || 0) > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      دائن + مدين (بحاجة لموازنة)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      حساب متوازن (0)
                    </span>
                  )}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-500 block mb-1">إجمالي الفواتير الصادرة</span>
                <span className="text-sm font-bold text-slate-800">
                  {detailsAccount.total_invoiced } ريال
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-500 block mb-1">إجمالي المدفوعات المستلمة</span>
                <span className="text-sm font-bold text-sky-700">
                  {detailsAccount.total_paid || 0} ريال
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-500 block mb-1">إجمالي المديونية المتأخرة (عليه)</span>
                <span className="text-sm font-bold text-rose-600">
                  {detailsAccount.total_outstanding||0} ريال
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailsAccount(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
