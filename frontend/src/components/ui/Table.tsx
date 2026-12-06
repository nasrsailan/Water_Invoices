import type { ReactNode } from 'react';
import { Inbox, ChevronRight, ChevronLeft } from 'lucide-react';

export const PAGE_SIZE = 10;

interface TableProps {
  headers: string[];
  children: ReactNode;
}

export function Table({ headers, children }: TableProps) {
  return (
    <div className="w-full overflow-hidden bg-white rounded-md border border-slate-200">
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse border border-slate-200 text-right text-xs">
          <thead>
            <tr className="bg-[#f0f4f8]">
              {headers.map((header, idx) => (
                <th
                  key={idx}
                  scope="col"
                  className="border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap bg-[#f0f4f8] text-center"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TableNumberCell({ index }: { index: number }) {
  return (
    <td className="border border-slate-200 px-2.5 py-2 text-xs text-slate-600 font-medium whitespace-nowrap align-middle text-center w-10 bg-slate-50/50">
      {index}
    </td>
  );
}

interface TablePaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function TablePagination({ currentPage, totalItems, pageSize = PAGE_SIZE, onPageChange }: TablePaginationProps) {
  const totalPages = Math.ceil(totalItems / pageSize);
  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers to show
  const getPageNumbers = () => {
    const pages: (number | '...')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="flex items-center justify-between px-3 py-2.5 bg-white border border-slate-200 border-t-0 rounded-b-md">
      {/* Info */}
      <div className="text-xs text-slate-500">
        عرض <span className="font-semibold text-slate-700">{startItem}</span> - <span className="font-semibold text-slate-700">{endItem}</span> من أصل <span className="font-semibold text-slate-700">{totalItems}</span> سجل
      </div>

      {/* Page Controls */}
      <div className="flex items-center gap-1">
        {/* Next (appears on right in RTL = forward) */}
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="الصفحة السابقة"
        >
          <ChevronRight size={14} />
        </button>

        {getPageNumbers().map((page, idx) =>
          page === '...' ? (
            <span key={`dots-${idx}`} className="px-1 text-xs text-slate-400 select-none">…</span>
          ) : (
            <button
              key={page}
              onClick={() => onPageChange(page as number)}
              className={`min-w-[26px] h-6 rounded text-xs font-medium transition-all ${
                currentPage === page
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {page}
            </button>
          )
        )}

        {/* Previous (appears on left in RTL = backward) */}
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          title="الصفحة التالية"
        >
          <ChevronLeft size={14} />
        </button>
      </div>
    </div>
  );
}

export function TableRow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <tr className={`hover:bg-slate-50/80 transition-colors duration-100 ${className}`}>
      {children}
    </tr>
  );
}

export function TableCell({ 
  children, 
  colSpan, 
  className = '' 
}: { 
  children: ReactNode; 
  colSpan?: number; 
  className?: string 
}) {
  return (
    <td 
      colSpan={colSpan} 
      className={`border border-slate-200 px-3 py-2 text-xs text-slate-700 whitespace-nowrap align-middle ${className}`}
    >
      {children}
    </td>
  );
}

export function TableEmptyState({
  title = "لا توجد سجلات حالياً",
  description = "لم يتم إضافة أي بيانات في هذا القسم بعد.",
  action
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="py-14 px-4 text-center flex flex-col items-center justify-center space-y-3">
      <div className="w-14 h-14 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
        <Inbox size={28} strokeWidth={1.5} />
      </div>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <p className="text-xs text-slate-500 max-w-sm">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export { TableActionMenu, type ActionMenuItem } from './TableActionMenu';
