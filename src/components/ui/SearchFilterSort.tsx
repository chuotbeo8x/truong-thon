import React from 'react';
import { Search, X, Filter, ArrowUpDown, Check } from 'lucide-react';
import { tokens } from './tokens';

export interface FilterChip {
  id: string;
  label: string;
  count?: number;
}

export interface SortOption {
  id: string;
  label: string;
}

export interface SearchFilterSortProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchPlaceholder?: string;

  filters?: FilterChip[];
  activeFilterId?: string;
  onFilterChange?: (id: string) => void;

  sortOptions?: SortOption[];
  activeSortId?: string;
  onSortChange?: (id: string) => void;

  totalResults?: number;
  filteredCount?: number;
  onClearAll?: () => void;
  className?: string;
}

export const SearchFilterSort: React.FC<SearchFilterSortProps> = ({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Tìm theo tên chủ hộ, số phòng (101, 202...), SĐT...',
  filters,
  activeFilterId,
  onFilterChange,
  sortOptions,
  activeSortId,
  onSortChange,
  totalResults,
  filteredCount,
  onClearAll,
  className = '',
}) => {
  const isFiltering = Boolean(
    searchQuery.trim() ||
      (activeFilterId && activeFilterId !== 'all' && activeFilterId !== '')
  );

  return (
    <div className={`space-y-2.5 ${className}`}>
      {/* Top Bar: Search Input & Sort Dropdown */}
      <div className="flex items-center gap-2">
        {/* Search input with leading icon and clear button */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className={`w-full text-xs sm:text-sm text-slate-900 bg-white placeholder:text-slate-400 border border-slate-200 hover:border-slate-300 rounded-xl pl-9 pr-8 py-2 min-h-[38px] transition-colors ${tokens.focusRing}`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Sort Select if provided */}
        {sortOptions && sortOptions.length > 0 && onSortChange && (
          <div className="relative shrink-0">
            <select
              value={activeSortId}
              onChange={(e) => onSortChange(e.target.value)}
              className={`appearance-none bg-white border border-slate-200 hover:border-slate-300 rounded-xl pl-3 pr-7 py-2 text-xs font-medium text-slate-700 min-h-[38px] cursor-pointer ${tokens.focusRing}`}
              aria-label="Sắp xếp danh sách"
            >
              {sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        )}
      </div>

      {/* Filter Chips & Counter */}
      {filters && filters.length > 0 && onFilterChange && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 text-xs select-none">
          <div className="flex items-center gap-1.5 flex-nowrap">
            {filters.map((filter) => {
              const isActive = activeFilterId === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => onFilterChange(filter.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                    tokens.focusRing
                  } ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                  }`}
                >
                  <span>{filter.label}</span>
                  {filter.count !== undefined && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {filter.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active status & Clear all */}
          {isFiltering && onClearAll && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-[11px] font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap px-1.5 py-0.5 rounded cursor-pointer shrink-0 underline"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      )}

      {/* Result Count Indicator */}
      {filteredCount !== undefined && totalResults !== undefined && (
        <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
          <span>
            Hiển thị <strong className="text-slate-800">{filteredCount}</strong>{' '}
            / {totalResults} hộ gia đình
          </span>
          {isFiltering && (
            <span className="text-emerald-700 font-medium">Đang lọc</span>
          )}
        </div>
      )}
    </div>
  );
};
