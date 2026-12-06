import { useState, useRef, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

export interface ActionMenuItem {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger' | 'warning' | 'info';
  disabled?: boolean;
  tooltip?: string;
  hidden?: boolean;
}

interface TableActionMenuProps {
  items: (ActionMenuItem | null | undefined | false)[];
  buttonTitle?: string;
}

export function TableActionMenu({ items, buttonTitle = 'خيارات الإجراءات' }: TableActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right: number }>({ top: 0, right: 0 });

  // Filter out falsy/hidden items
  const validItems = items.filter((item): item is ActionMenuItem => Boolean(item && !item.hidden));

  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const approxHeight = validItems.length * 36 + 16;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < approxHeight && rect.top > approxHeight;

    const top = openUp ? rect.top - approxHeight - 4 : rect.bottom + 4;
    // Align menu to the right side of the button in RTL layout
    let right = window.innerWidth - rect.right;
    if (right < 8) right = 8;
    if (right + 180 > window.innerWidth) right = Math.max(8, window.innerWidth - 188);

    setMenuPosition({ top, right });
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOpen) {
      updatePosition();
    }
    setIsOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        buttonRef.current && !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (validItems.length === 0) return null;

  return (
    <div className="relative inline-flex items-center justify-center">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        title={buttonTitle}
        className={`p-1.5 rounded-lg transition-all duration-150 cursor-pointer ${
          isOpen
            ? 'bg-slate-200/90 text-slate-800 shadow-inner'
            : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
        }`}
      >
        <MoreVertical size={16} />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            dir="rtl"
            style={{
              position: 'fixed',
              top: `${menuPosition.top}px`,
              right: `${menuPosition.right}px`,
            }}
            className="z-[9999] min-w-[170px] bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 px-1 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {validItems.map((item, idx) => {
              const isDanger = item.variant === 'danger';
              const isWarning = item.variant === 'warning';

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={item.disabled}
                  title={item.tooltip}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (item.disabled) return;
                    setIsOpen(false);
                    item.onClick();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg text-right transition-colors ${
                    item.disabled
                      ? 'opacity-40 cursor-not-allowed text-slate-400'
                      : isDanger
                      ? 'text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer'
                      : isWarning
                      ? 'text-amber-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer'
                  }`}
                >
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="flex-1">{item.label}</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
