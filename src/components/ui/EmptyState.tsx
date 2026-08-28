import React from 'react';
import {
  CheckCircle2,
  Droplet,
  Search,
  Inbox,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { Button } from './Button';

export type EmptyStatePreset =
  | 'no_attention'
  | 'all_water_recorded'
  | 'all_paid'
  | 'no_search_results'
  | 'no_activity';

export interface EmptyStateProps {
  preset?: EmptyStatePreset;
  title?: string;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  action?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  compact?: boolean;
  className?: string;
}

const presets: Record<
  EmptyStatePreset,
  {
    icon: React.ReactNode;
    iconBg: string;
    title: string;
    description: string;
  }
> = {
  no_attention: {
    icon: <Sparkles className="w-5 h-5 text-emerald-600" />,
    iconBg: 'bg-emerald-50 border-emerald-200/80',
    title: 'Không có việc cần xử lý gấp',
    description:
      'Các việc ưu tiên trong kỳ hiện tại đã được giải quyết hoặc chưa đến hạn chốt sổ.',
  },
  all_water_recorded: {
    icon: <Droplet className="w-5 h-5 text-sky-600" />,
    iconBg: 'bg-sky-50 border-sky-200/80',
    title: 'Đã hoàn thành ghi số nước',
    description:
      'Toàn bộ đồng hồ nước của các hộ gia đình đã được ghi nhận đầy đủ chỉ số.',
  },
  all_paid: {
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
    iconBg: 'bg-emerald-50 border-emerald-200/80',
    title: 'Đã thu đủ 100% tiền phí',
    description:
      'Tất cả các hộ gia đình đã hoàn thành nộp tiền sinh hoạt & tiền nước của kỳ.',
  },
  no_search_results: {
    icon: <Search className="w-5 h-5 text-slate-500" />,
    iconBg: 'bg-slate-100 border-slate-200',
    title: 'Không tìm thấy kết quả phù hợp',
    description:
      'Không có hộ dân nào khớp với từ khóa tìm kiếm hoặc bộ lọc đang chọn.',
  },
  no_activity: {
    icon: <Inbox className="w-5 h-5 text-slate-500" />,
    iconBg: 'bg-slate-100 border-slate-200',
    title: 'Chưa có dữ liệu hoạt động',
    description: 'Danh sách này hiện chưa có mục nào được ghi nhận.',
  },
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  preset,
  title,
  description,
  icon,
  action,
  secondaryAction,
  compact = false,
  className = '',
}) => {
  const currentPreset = preset ? presets[preset] : null;

  const displayIcon = icon || currentPreset?.icon || (
    <Inbox className="w-5 h-5 text-slate-500" />
  );
  const displayBg = currentPreset?.iconBg || 'bg-slate-100 border-slate-200';
  const displayTitle = title || currentPreset?.title || 'Không có dữ liệu';
  const displayDesc =
    description || currentPreset?.description || 'Chưa có thông tin để hiển thị.';

  const padding = compact ? 'p-4' : 'p-6 sm:p-8';

  return (
    <div
      className={`bg-white border border-slate-200/80 rounded-xl ${padding} text-center flex flex-col items-center justify-center shadow-2xs select-none ${className}`}
    >
      <div
        className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-2.5 shrink-0 ${displayBg}`}
      >
        {displayIcon}
      </div>

      <h4 className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug max-w-xs">
        {displayTitle}
      </h4>

      <div className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
        {displayDesc}
      </div>

      {(action || secondaryAction) && (
        <div className="mt-3.5 flex items-center justify-center gap-2 flex-wrap">
          {action && (
            <Button
              size="sm"
              variant="primary"
              onClick={action.onClick}
              leftIcon={action.icon}
            >
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              size="sm"
              variant="secondary"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
