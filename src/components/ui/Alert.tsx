import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
  onClose?: () => void;
  className?: string;
}

const variantStyles: Record<
  AlertVariant,
  {
    container: string;
    iconColor: string;
    titleColor: string;
    textColor: string;
    actionColor: string;
    icon: React.ReactNode;
  }
> = {
  info: {
    container: 'bg-sky-50/80 border-sky-200/80 text-sky-900',
    iconColor: 'text-sky-600',
    titleColor: 'text-sky-950',
    textColor: 'text-sky-800',
    actionColor: 'bg-sky-600 hover:bg-sky-700 text-white',
    icon: <Info className="w-4 h-4" />,
  },
  success: {
    container: 'bg-emerald-50/80 border-emerald-200/80 text-emerald-900',
    iconColor: 'text-emerald-600',
    titleColor: 'text-emerald-950',
    textColor: 'text-emerald-800',
    actionColor: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  warning: {
    container: 'bg-amber-50/80 border-amber-200/80 text-amber-900',
    iconColor: 'text-amber-600',
    titleColor: 'text-amber-950',
    textColor: 'text-amber-800',
    actionColor: 'bg-amber-600 hover:bg-amber-700 text-white',
    icon: <AlertTriangle className="w-4 h-4" />,
  },
  error: {
    container: 'bg-rose-50/80 border-rose-200/80 text-rose-900',
    iconColor: 'text-rose-600',
    titleColor: 'text-rose-950',
    textColor: 'text-rose-800',
    actionColor: 'bg-rose-600 hover:bg-rose-700 text-white',
    icon: <AlertCircle className="w-4 h-4" />,
  },
};

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  action,
  onClose,
  className = '',
}) => {
  const styles = variantStyles[variant] || variantStyles.info;

  return (
    <div
      role="alert"
      className={`p-3.5 sm:p-4 rounded-xl border ${styles.container} flex items-start justify-between gap-3 shadow-2xs transition-all tt-fade-in ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className={`mt-0.5 shrink-0 ${styles.iconColor}`}>{styles.icon}</div>
        <div className="min-w-0 flex-1">
          {title && (
            <h4 className={`text-xs font-semibold ${styles.titleColor} leading-tight mb-0.5`}>
              {title}
            </h4>
          )}
          <div className={`text-xs ${styles.textColor} leading-relaxed`}>{children}</div>
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className={`mt-2.5 px-3 py-1.5 rounded-lg text-xs font-medium ${styles.actionColor} transition-colors cursor-pointer shadow-2xs active:scale-95`}
            >
              {action.label}
            </button>
          )}
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-black/5 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
