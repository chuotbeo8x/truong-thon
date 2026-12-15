import React from 'react';
import {
  CheckCircle2,
  Clock,
  Droplet,
  AlertTriangle,
  Flame,
  HelpCircle,
  Home,
} from 'lucide-react';
import { tokens } from './tokens';

export type StatusType =
  | 'paid'
  | 'unpaid'
  | 'partial'
  | 'pending_water'
  | 'exempt'
  | 'urgent'
  | 'neutral';

export interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  size?: 'sm' | 'md';
  showIcon?: boolean;
  className?: string;
}

const statusConfig: Record<
  StatusType,
  {
    classes: string;
    icon: React.ReactNode;
    defaultLabel: string;
  }
> = {
  paid: {
    classes: tokens.status.paid.badge,
    icon: <CheckCircle2 className="w-3 h-3 text-emerald-700" />,
    defaultLabel: 'Đã nộp đủ',
  },
  unpaid: {
    classes: tokens.status.unpaid.badge,
    icon: <Clock className="w-3 h-3 text-rose-700" />,
    defaultLabel: 'Chưa nộp',
  },
  partial: {
    classes: tokens.status.partial.badge,
    icon: <AlertTriangle className="w-3 h-3 text-amber-700" />,
    defaultLabel: 'Nộp một phần',
  },
  pending_water: {
    classes: tokens.status.pending_water.badge,
    icon: <Droplet className="w-3 h-3 text-sky-700" />,
    defaultLabel: 'Chưa ghi nước',
  },
  exempt: {
    classes: tokens.status.exempt.badge,
    icon: <Home className="w-3 h-3 text-slate-500" />,
    defaultLabel: 'Phòng trống',
  },
  urgent: {
    classes: tokens.status.urgent.badge,
    icon: <Flame className="w-3 h-3 text-white fill-white" />,
    defaultLabel: 'Gấp',
  },
  neutral: {
    classes: tokens.status.neutral.badge,
    icon: <HelpCircle className="w-3 h-3 text-slate-700" />,
    defaultLabel: 'Chưa xác định',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  size = 'md',
  showIcon = true,
  className = '',
}) => {
  const config = statusConfig[status] || statusConfig.neutral;
  const displayText = label || config.defaultLabel;

  const sizeClasses =
    size === 'sm'
      ? 'px-1.5 py-0.5 text-[10px] gap-1'
      : 'px-2 py-0.5 text-[11px] gap-1.5 font-medium';

  return (
    <span
      className={`inline-flex items-center rounded-md border font-semibold select-none leading-none shrink-0 ${
        config.classes
      } ${sizeClasses} ${className}`}
    >
      {showIcon && <span className="shrink-0">{config.icon}</span>}
      <span>{displayText}</span>
    </span>
  );
};
