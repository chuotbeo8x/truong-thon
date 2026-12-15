import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useOverlayStack } from './OverlayStack';

export interface OffCanvasProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  position?: 'right' | 'left';
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'sm' | 'md' | 'lg';
}

const widthClasses = {
  sm: 'max-w-xs',
  md: 'max-w-md',
  lg: 'max-w-lg',
};

export const OffCanvas: React.FC<OffCanvasProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  position = 'right',
  children,
  footer,
  width = 'md',
}) => {
  const containerRef = useOverlayStack(isOpen, onClose);

  if (!isOpen || typeof document === 'undefined') return null;

  const isRight = position === 'right';
  const slideAnimation = isRight ? 'tt-slide-right' : 'tt-slide-left';
  const borderEdge = isRight ? 'border-l' : 'border-r';

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex bg-slate-900/40 backdrop-blur-xs tt-fade-in ${
        isRight ? 'justify-end' : 'justify-start'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className={`bg-white w-full ${widthClasses[width]} h-full shadow-2xl flex flex-col ${borderEdge} border-slate-200/80 outline-none ${slideAnimation}`}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {title && (
                <h3 className="font-semibold text-base text-slate-900 leading-tight truncate">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            aria-label="Đóng"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-xs text-slate-700">
          {children}
        </div>

        {footer && (
          <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/50 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
