import React from 'react';

export const Spinner: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  color?: string;
}> = ({ size = 'sm', className = '' }) => {
  const sizeClass =
    size === 'xs'
      ? 'w-3.5 h-3.5 border-[1.5px]'
      : size === 'md'
      ? 'w-6 h-6 border-2'
      : size === 'lg'
      ? 'w-8 h-8 border-3'
      : 'w-4 h-4 border-2';

  return (
    <div
      className={`inline-block rounded-full border-slate-200 border-t-emerald-600 animate-spin shrink-0 ${sizeClass} ${className}`}
      role="status"
      aria-label="Đang tải..."
    />
  );
};

export const Skeleton: React.FC<{
  className?: string;
  rounded?: string;
}> = ({ className = 'h-4 w-full', rounded = 'rounded-lg' }) => {
  return (
    <div
      className={`bg-slate-100/90 animate-pulse ${rounded} ${className}`}
      aria-hidden="true"
    />
  );
};

/** Skeleton for Top Monthly Money Strip */
export const SummaryValuesSkeleton: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  return (
    <div
      className={`bg-white border border-slate-200/80 rounded-xl p-4 sm:p-5 shadow-2xs space-y-3 select-none ${className}`}
    >
      <div className="flex justify-between items-center">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3.5 w-20" />
      </div>
      <div className="grid grid-cols-2 gap-4 pt-1">
        <div className="space-y-1.5">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-6 w-28" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <Skeleton className="h-2 w-full rounded-full mt-2" />
    </div>
  );
};

/** Skeleton for a list of Household rows */
export const HouseholdListSkeleton: React.FC<{
  count?: number;
  className?: string;
}> = ({ count = 4, className = '' }) => {
  return (
    <div className={`space-y-2 select-none ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white border border-slate-200/80 rounded-xl p-3 sm:p-3.5 shadow-2xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3.5 w-16 rounded-md" />
              </div>
              <Skeleton className="h-2.5 w-40" />
            </div>
          </div>
          <div className="space-y-1 text-right shrink-0 hidden xs:block">
            <Skeleton className="h-3.5 w-20 ml-auto" />
            <Skeleton className="h-2.5 w-12 ml-auto" />
          </div>
        </div>
      ))}
    </div>
  );
};

/** Skeleton for Modal / Sheet content */
export const ModalSheetSkeleton: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  return (
    <div className={`space-y-4 p-4 sm:p-6 select-none ${className}`}>
      <div className="space-y-1.5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-3 w-56" />
      </div>

      <div className="space-y-3 pt-2">
        <div className="space-y-1">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
        <div className="space-y-1">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
        <div className="space-y-1">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
        <Skeleton className="h-9 w-20 rounded-xl" />
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
    </div>
  );
};

/** Full Page Initial Loading Skeleton */
export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-5 animate-in fade-in duration-200 select-none">
      {/* Top Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-2.5 w-48" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-44" />
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-2xs space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-44" />
            </div>
          </div>
          <SummaryValuesSkeleton />
        </div>

        <div className="md:col-span-5 space-y-4">
          <Skeleton className="h-4 w-32" />
          <HouseholdListSkeleton count={3} />
        </div>
      </div>
    </div>
  );
};

export const LoadingOverlay: React.FC<{
  message?: string;
}> = ({ message = 'Đang đồng bộ dữ liệu...' }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-2xs animate-in fade-in duration-150 p-4"
    >
      <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200/80 shadow-xl flex items-center gap-3.5 max-w-sm w-full select-none">
        <Spinner size="md" />
        <span className="text-xs sm:text-sm font-semibold text-slate-800">
          {message}
        </span>
      </div>
    </div>
  );
};
