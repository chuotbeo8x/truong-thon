import React from 'react';
import { tokens } from './tokens';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'dark'
  | 'ghost'
  | 'destructive'
  | 'destructive-outline'
  | 'outline';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon-sm' | 'icon-md';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-2xs border border-emerald-700/20',
  secondary:
    'bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 border border-slate-200/90 shadow-2xs',
  dark:
    'bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white shadow-2xs border border-slate-900',
  outline:
    'bg-transparent hover:bg-slate-50 active:bg-slate-100 text-slate-700 border border-slate-300',
  ghost:
    'bg-transparent hover:bg-slate-100 active:bg-slate-200 text-slate-600 hover:text-slate-900 border border-transparent',
  destructive:
    'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white shadow-2xs border border-rose-700/20',
  'destructive-outline':
    'bg-rose-50/70 hover:bg-rose-100 active:bg-rose-200 text-rose-700 border border-rose-200/80',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'text-xs font-medium py-1.5 px-3 rounded-lg min-h-[36px] gap-1.5',
  md: 'text-xs sm:text-sm font-medium py-2 px-3.5 sm:px-4 rounded-xl min-h-[40px] gap-2',
  lg: 'text-sm font-semibold py-2.5 px-5 rounded-xl min-h-[44px] gap-2.5',
  'icon-sm': 'w-8 h-8 rounded-lg p-0 flex items-center justify-center',
  'icon-md': 'w-10 h-10 rounded-xl p-0 flex items-center justify-center',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      className = '',
      disabled = false,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isIconOnly = size === 'icon-sm' || size === 'icon-md';
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 ${tokens.interactive} ${tokens.focusRing} ${
          variantStyles[variant]
        } ${sizeStyles[size]} ${fullWidth ? 'w-full' : ''} ${
          isDisabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''
        } ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <span
              className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0"
              aria-hidden="true"
            />
            {!isIconOnly && children && (
              <span className="opacity-80">{children}</span>
            )}
          </>
        ) : (
          <>
            {leftIcon && <span className="shrink-0">{leftIcon}</span>}
            {children && <span>{children}</span>}
            {rightIcon && <span className="shrink-0">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
