import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, AlertTriangle, X } from 'lucide-react';

export type DialogVariant = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: DialogVariant;
  isLoading?: boolean;
}

const variantConfig: Record<
  DialogVariant,
  {
    icon: React.ReactNode;
    iconBg: string;
    confirmButton: string;
  }
> = {
  danger: {
    icon: <AlertCircle className="w-5 h-5 text-rose-600" />,
    iconBg: 'bg-rose-50 border-rose-100',
    confirmButton: 'bg-rose-600 hover:bg-rose-700 text-white',
  },
  warning: {
    icon: <AlertTriangle className="w-5 h-5 text-amber-600" />,
    iconBg: 'bg-amber-50 border-amber-100',
    confirmButton: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  info: {
    icon: <HelpCircle className="w-5 h-5 text-sky-600" />,
    iconBg: 'bg-sky-50 border-sky-100',
    confirmButton: 'bg-slate-900 hover:bg-slate-800 text-white',
  },
  success: {
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
    iconBg: 'bg-emerald-50 border-emerald-100',
    confirmButton: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
};

export const Dialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy bỏ',
  variant = 'info',
  isLoading = false,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const config = variantConfig[variant];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onClose();
      }}
    >
      <div
        className="bg-white w-full max-w-sm rounded-2xl border border-slate-200/80 p-5 shadow-xl relative animate-in zoom-in-95 duration-150"
        role="alertdialog"
        aria-modal="true"
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${config.iconBg}`}
          >
            {config.icon}
          </div>
          <div className="flex-1 min-w-0 pr-1">
            <h3 className="font-semibold text-base text-slate-900 leading-snug">
              {title}
            </h3>
            <div className="text-xs text-slate-500 mt-1 leading-relaxed">
              {description}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-xs active:scale-95 disabled:opacity-50 flex items-center gap-1.5 ${config.confirmButton}`}
          >
            {isLoading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Đang xử lý...</span>
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
