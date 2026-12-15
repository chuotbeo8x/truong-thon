import React from 'react';
import {
  AlertCircle,
  WifiOff,
  RefreshCw,
  Save,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { Button } from './Button';

export type ErrorType =
  | 'failed_save'
  | 'failed_load'
  | 'network_error'
  | 'stale_data'
  | 'generic';

export interface ErrorStateProps {
  type?: ErrorType;
  title?: string;
  whatHappened?: React.ReactNode;
  isSavedStatus?: string;
  actionNext?: React.ReactNode;
  onRetry?: () => void;
  onDismiss?: () => void;
  isRetrying?: boolean;
  compact?: boolean;
  className?: string;
}

const errorConfigs: Record<
  ErrorType,
  {
    icon: React.ReactNode;
    title: string;
    whatHappened: string;
    isSavedStatus: string;
    actionLabel: string;
  }
> = {
  failed_save: {
    icon: <Save className="w-5 h-5 text-rose-600" />,
    title: 'Lưu dữ liệu không thành công',
    whatHappened: 'Hệ thống gặp sự cố khi ghi nhận dữ liệu vào sổ bộ.',
    isSavedStatus:
      'Dữ liệu vừa nhập vẫn còn nguyên vẹn trên màn hình và chưa bị mất.',
    actionLabel: 'Thử lưu lại',
  },
  failed_load: {
    icon: <AlertCircle className="w-5 h-5 text-rose-600" />,
    title: 'Không thể tải sổ bộ cư dân',
    whatHappened: 'Không thể tải danh sách hộ gia đình và dữ liệu kỳ thu.',
    isSavedStatus: 'Dữ liệu trước đó được lưu an toàn trên máy của bạn.',
    actionLabel: 'Tải lại danh sách',
  },
  network_error: {
    icon: <WifiOff className="w-5 h-5 text-amber-600" />,
    title: 'Mất kết nối mạng tạm thời',
    whatHappened: 'Thiết bị đang không thể kết nối tới máy chủ tổ dân phố.',
    isSavedStatus:
      'Các thao tác ghi số nước và ghi thu vẫn được lưu trữ tạm thời tại máy.',
    actionLabel: 'Thử kết nối lại',
  },
  stale_data: {
    icon: <RotateCcw className="w-5 h-5 text-sky-600" />,
    title: 'Dữ liệu kỳ thu cần làm mới',
    whatHappened: 'Có thay đổi mới phát sinh trên sổ bộ tổ dân phố.',
    isSavedStatus: 'Cần đồng bộ để hiển thị số liệu mới nhất.',
    actionLabel: 'Làm mới ngay',
  },
  generic: {
    icon: <ShieldAlert className="w-5 h-5 text-rose-600" />,
    title: 'Đã xảy ra lỗi ngoài dự kiến',
    whatHappened: 'Thao tác không thể hoàn thành trong lúc này.',
    isSavedStatus: 'Trạng thái hiện tại đã được giữ nguyên.',
    actionLabel: 'Thử lại',
  },
};

export const ErrorState: React.FC<ErrorStateProps> = ({
  type = 'generic',
  title,
  whatHappened,
  isSavedStatus,
  actionNext,
  onRetry,
  onDismiss,
  isRetrying = false,
  compact = false,
  className = '',
}) => {
  const config = errorConfigs[type];

  const displayTitle = title || config.title;
  const displayHappened = whatHappened || config.whatHappened;
  const displaySaved = isSavedStatus || config.isSavedStatus;

  if (compact) {
    return (
      <div
        role="alert"
        className={`bg-rose-50/90 border border-rose-200/90 rounded-xl p-3 shadow-2xs flex items-start justify-between gap-3 text-xs ${className}`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 text-rose-600 shrink-0">{config.icon}</div>
          <div className="min-w-0">
            <h5 className="font-semibold text-rose-950 leading-tight">
              {displayTitle}
            </h5>
            <p className="text-rose-800 text-[11px] mt-0.5 leading-snug">
              {displayHappened} {displaySaved}
            </p>
          </div>
        </div>
        {onRetry && (
          <Button
            size="sm"
            variant="destructive"
            onClick={onRetry}
            isLoading={isRetrying}
            className="shrink-0"
          >
            {config.actionLabel}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`bg-white border border-rose-200/90 rounded-xl p-5 sm:p-6 shadow-2xs text-left select-none ${className}`}
    >
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
          {config.icon}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-slate-900 leading-snug">
            {displayTitle}
          </h4>

          {/* 3-question recovery format */}
          <div className="mt-3 space-y-2 text-xs">
            <div className="bg-rose-50/50 p-2.5 rounded-lg border border-rose-100/80">
              <span className="font-semibold text-rose-950 block mb-0.5">
                Chuyện gì đã xảy ra?
              </span>
              <span className="text-rose-800 block break-words [overflow-wrap:anywhere]">
                {displayHappened}
              </span>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <span className="font-semibold text-slate-900 block mb-0.5">
                Dữ liệu của tôi có bị mất không?
              </span>
              <span className="text-slate-600 block break-words [overflow-wrap:anywhere]">
                {displaySaved}
              </span>
            </div>

            {actionNext && (
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <span className="font-semibold text-slate-900 block mb-0.5">
                  Tôi có thể làm gì tiếp theo?
                </span>
                <span className="text-slate-600 block break-words [overflow-wrap:anywhere]">
                  {actionNext}
                </span>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="mt-4 flex items-center gap-2">
            {onRetry && (
              <Button
                size="sm"
                variant="primary"
                onClick={onRetry}
                isLoading={isRetrying}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                {config.actionLabel}
              </Button>
            )}
            {onDismiss && (
              <Button size="sm" variant="ghost" onClick={onDismiss}>
                Bỏ qua
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
