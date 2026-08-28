import React from 'react';

export const Spinner: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  color?: string;
}> = ({ size = 'sm', className = '', color = 'border-emerald-600' }) => {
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
      className={`inline-block rounded-full border-slate-200 border-t-emerald-600 animate-spin ${sizeClass} ${className}`}
      role="status"
      aria-label="Đang tải..."
    />
  );
};

export const Skeleton: React.FC<{
  className?: string;
  rounded?: string;
}> = ({ className = 'h-4 w-full', rounded = 'rounded-md' }) => {
  return (
    <div
      className={`bg-slate-100 animate-pulse ${rounded} ${className}`}
      aria-hidden="true"
    />
  );
};

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Top Banner Skeleton */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex justify-between items-center">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="grid grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-6 w-24" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-6 w-24" />
          </div>
        </div>
      </div>

      {/* Action Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>

      {/* List items Skeleton */}
      <div className="space-y-2 pt-2">
        <Skeleton className="h-4 w-36 mb-2" />
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-xs flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="w-9 h-9 rounded-lg" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-2.5 w-36" />
              </div>
            </div>
            <Skeleton className="h-6 w-16 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const LoadingOverlay: React.FC<{
  message?: string;
}> = ({ message = 'Đang đồng bộ dữ liệu...' }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white px-5 py-4 rounded-xl border border-slate-200/80 shadow-xl flex items-center gap-3">
        <Spinner size="md" />
        <span className="text-xs font-medium text-slate-800">{message}</span>
      </div>
    </div>
  );
};
