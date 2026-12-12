import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from './Icons';
import { getPageCount, normalizePage } from '../utils/pagination';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  className?: string;
}

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: Array<number | 'ellipsis'> = [1];

  if (current > 3) {
    pages.push('ellipsis');
  }

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (current < total - 2) {
    pages.push('ellipsis');
  }

  pages.push(total);
  return pages;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  className = '',
}) => {
  const countFromItems = getPageCount(totalItems, pageSize);
  const effectiveTotalPages = totalPages === countFromItems ? totalPages : countFromItems;
  const safePage = normalizePage(currentPage, totalItems, pageSize);
  useEffect(() => {
    if (currentPage !== safePage) onPageChange(safePage);
  }, [currentPage, safePage, onPageChange]);

  if (effectiveTotalPages <= 1) return null;

  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);
  const pages = getPageNumbers(safePage, effectiveTotalPages);

  const handleChange = (page: number) => {
    if (page < 1 || page > effectiveTotalPages || page === safePage) return;
    onPageChange(page);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200/70 dark:border-slate-800/70 ${className}`}
    >
      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        Showing <span className="font-medium text-slate-700 dark:text-slate-200">{startItem}–{endItem}</span> of{' '}
        <span className="font-medium text-slate-700 dark:text-slate-200">{totalItems}</span>
      </p>

      <nav aria-label="Pagination" className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => handleChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <ChevronLeft size={14} />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <div className="flex items-center gap-0.5">
          {pages.map((p, idx) =>
            p === 'ellipsis' ? (
              <span
                key={`ellipsis-${idx}`}
                className="px-2 py-1 text-xs text-slate-400 dark:text-slate-500 select-none"
              >
                ...
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => handleChange(p)}
                aria-current={p === safePage ? 'page' : undefined}
                className={`min-w-[30px] h-[30px] px-2 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                  p === safePage
                    ? 'bg-sky-500/15 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400 ring-1 ring-sky-500/30 dark:ring-sky-400/30'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                {p}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          onClick={() => handleChange(safePage + 1)}
          disabled={safePage >= effectiveTotalPages}
          aria-label="Next page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight size={14} />
        </button>
      </nav>
    </div>
  );
};
