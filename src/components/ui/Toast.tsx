import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  type?: ToastType;
  title?: string;
  message: string;
  duration?: number;
  action?: ToastAction;
}

interface ToastProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

const toastStyles: Record<
  ToastType,
  {
    bg: string;
    border: string;
    icon: React.ReactNode;
    titleColor: string;
    textColor: string;
    progressBar: string;
  }
> = {
  success: {
    bg: 'bg-white',
    border: 'border-emerald-200',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
    titleColor: 'text-slate-900',
    textColor: 'text-slate-600',
    progressBar: 'bg-emerald-500',
  },
  info: {
    bg: 'bg-white',
    border: 'border-sky-200',
    icon: <Info className="w-4 h-4 text-sky-600" />,
    titleColor: 'text-slate-900',
    textColor: 'text-slate-600',
    progressBar: 'bg-sky-500',
  },
  warning: {
    bg: 'bg-white',
    border: 'border-amber-200',
    icon: <AlertTriangle className="w-4 h-4 text-amber-600" />,
    titleColor: 'text-slate-900',
    textColor: 'text-slate-600',
    progressBar: 'bg-amber-500',
  },
  error: {
    bg: 'bg-white',
    border: 'border-rose-200',
    icon: <AlertCircle className="w-4 h-4 text-rose-600" />,
    titleColor: 'text-slate-900',
    textColor: 'text-slate-600',
    progressBar: 'bg-rose-500',
  },
};

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const type = toast.type || 'success';
  const duration = toast.duration || 3500;
  const style = toastStyles[type];
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismissRef.current(toast.id);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, duration]);

  return (
    <div
      role="status"
      className={`relative overflow-hidden w-full max-w-sm rounded-xl border ${style.border} ${style.bg} p-3.5 shadow-lg flex items-start gap-3 tt-slide-down`}
    >
      <div className="mt-0.5 shrink-0">{style.icon}</div>
      <div className="flex-1 min-w-0 pr-1">
        {toast.title && (
          <h5 className={`text-xs font-semibold ${style.titleColor} leading-tight mb-0.5`}>
            {toast.title}
          </h5>
        )}
        <p className={`text-xs ${style.textColor} leading-snug font-normal`}>
          {toast.message}
        </p>
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              onDismissRef.current(toast.id);
            }}
            className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition-colors cursor-pointer"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismissRef.current(toast.id)}
        aria-label="Đóng thông báo"
        className="text-slate-400 hover:text-slate-700 p-0.5 rounded transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      {/* CSS-animated progress bar (60fps, zero React re-renders) */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-100">
        <div
          className={`h-full ${style.progressBar} tt-toast-progress`}
          style={{ animationDuration: `${duration}ms` }}
        />
      </div>
    </div>
  );
};

export const ToastContainer: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0 || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] flex flex-col items-center gap-2 w-full max-w-md px-4 pointer-events-none">
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto w-full flex justify-center">
          <Toast toast={toast} onDismiss={onDismiss} />
        </div>
      ))}
    </div>,
    document.body
  );
};
