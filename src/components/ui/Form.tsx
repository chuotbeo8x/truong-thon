import React, { createContext, useContext, useId } from 'react';
import { AlertCircle, ChevronDown, Check } from 'lucide-react';
import { tokens } from './tokens';

const FormFieldIdContext = createContext<string | undefined>(undefined);

/**
 * 1. FormField Wrapper
 * Provides consistent Label, Required mark, Helper Text, Error Message, and accessible ID binding.
 */
export interface FormFieldProps {
  label?: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
  helperText?: string;
  id?: string;
  className?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  required = false,
  optional = false,
  error,
  helperText,
  id,
  className = '',
  children,
}) => {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <FormFieldIdContext.Provider value={fieldId}>
      <div className={`space-y-1.5 ${className}`}>
        {label && (
          <div className="flex items-center justify-between">
            <label
              htmlFor={fieldId}
              className="block text-xs font-semibold text-slate-900 select-none"
            >
              {label}
              {required && <span className="text-rose-600 ml-0.5">*</span>}
              {optional && (
                <span className="text-[11px] font-normal text-slate-500 ml-1.5">
                  (Tùy chọn)
                </span>
              )}
            </label>
          </div>
        )}

        <div>{children}</div>

        {error ? (
          <div
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 font-medium tt-fade-in"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : helperText ? (
          <p className="text-[11px] text-slate-500 leading-snug">{helperText}</p>
        ) : null}
      </div>
    </FormFieldIdContext.Provider>
  );
};

/**
 * 2. TextInput Component
 */
export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean | string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  addonRight?: string;
  addonLeft?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      error,
      leftIcon,
      rightIcon,
      addonRight,
      addonLeft,
      className = '',
      disabled,
      id,
      ...props
    },
    ref
  ) => {
    const contextId = useContext(FormFieldIdContext);
    const inputId = id ?? contextId;
    const hasError = Boolean(error);

    return (
      <div className="relative flex items-center w-full">
        {addonLeft && (
          <span className="inline-flex items-center px-3 py-2 border border-r-0 border-slate-200 bg-slate-50 text-slate-600 text-xs font-medium rounded-l-xl select-none shrink-0 min-h-[40px]">
            {addonLeft}
          </span>
        )}
        {leftIcon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none flex items-center justify-center">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          className={`w-full text-xs sm:text-sm text-slate-900 bg-white placeholder:text-slate-400 border rounded-xl px-3.5 py-2 transition-colors min-h-[40px] ${
            tokens.focusRing
          } ${
            hasError
              ? 'border-rose-400 focus-visible:ring-rose-500 bg-rose-50/20'
              : 'border-slate-200 hover:border-slate-300 focus-visible:border-emerald-600'
          } ${leftIcon ? 'pl-9' : ''} ${
            rightIcon || addonRight ? 'pr-12' : ''
          } ${addonLeft ? 'rounded-l-none' : ''} ${
            addonRight ? 'rounded-r-none' : ''
          } ${
            disabled
              ? 'bg-slate-100/80 text-slate-600 border-slate-200 cursor-not-allowed select-none'
              : ''
          } ${className}`}
          {...props}
        />
        {rightIcon && !addonRight && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 flex items-center justify-center pointer-events-none">
            {rightIcon}
          </span>
        )}
        {addonRight && (
          <span className="inline-flex items-center px-3 py-2 border border-l-0 border-slate-200 bg-slate-50 text-slate-600 text-xs font-medium rounded-r-xl select-none shrink-0 min-h-[40px]">
            {addonRight}
          </span>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

/**
 * 3. Currency / Numeric Input
 */
export interface CurrencyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value?: number | string;
  onChangeValue?: (val: number) => void;
  suffix?: string;
  error?: boolean | string;
}

export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  value,
  onChangeValue,
  suffix = 'đ',
  error,
  disabled,
  className = '',
  placeholder = '0',
  ...props
}) => {
  const numVal =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? Math.max(0, Math.round(value))
        : 0
      : parseInt(String(value ?? '').replace(/\D/g, ''), 10) || 0;

  const displayString = numVal > 0 ? numVal.toLocaleString('vi-VN') : '';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const parsed = raw === '' ? 0 : parseInt(raw, 10) || 0;
    if (onChangeValue) onChangeValue(parsed);
  };

  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      value={displayString}
      onChange={handleChange}
      placeholder={placeholder}
      addonRight={suffix}
      error={error}
      disabled={disabled}
      className={`tabular-nums text-right font-semibold ${className}`}
    />
  );
};

/**
 * 4. Textarea Component
 */
export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean | string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ error, disabled, className = '', rows = 3, id, ...props }, ref) => {
    const contextId = useContext(FormFieldIdContext);
    const textareaId = id ?? contextId;
    const hasError = Boolean(error);

    return (
      <textarea
        ref={ref}
        id={textareaId}
        disabled={disabled}
        rows={rows}
        className={`w-full text-xs sm:text-sm text-slate-900 bg-white placeholder:text-slate-400 border rounded-xl p-3 transition-colors ${
          tokens.focusRing
        } ${
          hasError
            ? 'border-rose-400 focus-visible:ring-rose-500 bg-rose-50/20'
            : 'border-slate-200 hover:border-slate-300 focus-visible:border-emerald-600'
        } ${
          disabled
            ? 'bg-slate-100 text-slate-600 border-slate-200 cursor-not-allowed select-none'
            : ''
        } ${className}`}
        {...props}
      />
    );
  }
);

Textarea.displayName = 'Textarea';

/**
 * 5. Select Component
 */
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  error?: boolean | string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ options, error, disabled, className = '', id, ...props }, ref) => {
    const contextId = useContext(FormFieldIdContext);
    const selectId = id ?? contextId;
    const hasError = Boolean(error);

    return (
      <div className="relative w-full">
        <select
          ref={ref}
          id={selectId}
          disabled={disabled}
          className={`w-full appearance-none text-xs sm:text-sm text-slate-900 bg-white border rounded-xl pl-3.5 pr-9 py-2 transition-colors min-h-[40px] cursor-pointer ${
            tokens.focusRing
          } ${
            hasError
              ? 'border-rose-400 focus-visible:ring-rose-500 bg-rose-50/20'
              : 'border-slate-200 hover:border-slate-300 focus-visible:border-emerald-600'
          } ${
            disabled
              ? 'bg-slate-100 text-slate-600 border-slate-200 cursor-not-allowed select-none'
              : ''
          } ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
    );
  }
);

Select.displayName = 'Select';

/**
 * 6. Checkbox Component
 */
export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: string;
  error?: boolean | string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, error, disabled, className = '', id, ...props }, ref) => {
    const autoId = useId();
    const inputId = id || autoId;
    const hasError = Boolean(error);

    return (
      <div className={`flex items-start gap-2.5 ${className}`}>
        <div className="relative flex items-center justify-center mt-0.5">
          <input
            ref={ref}
            type="checkbox"
            id={inputId}
            disabled={disabled}
            className={`peer appearance-none w-4.5 h-4.5 rounded-md border transition-all cursor-pointer ${
              tokens.focusRing
            } ${
              hasError
                ? 'border-rose-400 bg-rose-50'
                : 'border-slate-300 hover:border-slate-400 bg-white checked:bg-emerald-600 checked:border-emerald-600'
            } ${
              disabled
                ? 'bg-slate-100 border-slate-200 cursor-not-allowed opacity-60'
                : ''
            }`}
            {...props}
          />
          <Check
            className="w-3 h-3 text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 stroke-[3] transition-opacity"
            aria-hidden="true"
          />
        </div>

        {label && (
          <div className="text-xs select-none">
            <label
              htmlFor={inputId}
              className={`font-medium cursor-pointer ${
                disabled ? 'text-slate-600 cursor-not-allowed' : 'text-slate-900'
              }`}
            >
              {label}
            </label>
            {description && (
              <p className="text-[11px] text-slate-600 mt-0.5">{description}</p>
            )}
            {typeof error === 'string' && (
              <p className="text-xs text-rose-600 mt-0.5 font-medium">{error}</p>
            )}
          </div>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';

/**
 * 7. Radio & RadioGroup
 */
export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  name: string;
  options: RadioOption[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  className?: string;
}

export const RadioGroup: React.FC<RadioGroupProps> = ({
  name,
  options,
  value,
  onChange,
  disabled = false,
  className = '',
}) => {
  return (
    <div className={`space-y-2 ${className}`} role="radiogroup">
      {options.map((opt) => {
        const isChecked = value === opt.value;
        const isDisabled = disabled || opt.disabled;

        return (
          <label
            key={opt.value}
            className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer ${
              isChecked
                ? 'border-emerald-500 bg-emerald-50/40'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            } ${isDisabled ? 'opacity-50 cursor-not-allowed bg-slate-50' : ''}`}
          >
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={isChecked}
              disabled={isDisabled}
              onChange={() => onChange(opt.value)}
              className={`mt-0.5 w-4 h-4 text-emerald-600 border-slate-300 focus:ring-emerald-500 cursor-pointer ${
                isDisabled ? 'cursor-not-allowed' : ''
              }`}
            />
            <div className="text-xs select-none">
              <span className="font-semibold text-slate-900 block leading-tight">
                {opt.label}
              </span>
              {opt.description && (
                <span className="text-[11px] text-slate-600 block mt-0.5 leading-snug">
                  {opt.description}
                </span>
              )}
            </div>
          </label>
        );
      })}
    </div>
  );
};

/**
 * 8. Toggle / Switch Component
 */
export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  subtitle?: string;
  disabled?: boolean;
  className?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  label,
  subtitle,
  disabled = false,
  className = '',
}) => {
  return (
    <label
      className={`flex items-center justify-between gap-3 cursor-pointer select-none ${
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      } ${className}`}
    >
      {(label || subtitle) && (
        <div className="text-xs">
          {label && <span className="font-medium text-slate-900 block">{label}</span>}
          {subtitle && (
            <span className="text-[11px] text-slate-600 block">{subtitle}</span>
          )}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
          tokens.focusRing
        } ${checked ? 'bg-emerald-600' : 'bg-slate-300'}`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
};

/**
 * 9. Segmented Control Component
 */
export interface SegmentOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  badge?: number | string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (val: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  size = 'md',
  className = '',
}: SegmentedControlProps<T>) {
  const py = size === 'sm' ? 'py-1' : 'py-1.5';
  const px = size === 'sm' ? 'px-2' : 'px-2.5';
  const text = size === 'sm' ? 'text-xs' : 'text-xs sm:text-sm';

  return (
    <div
      role="tablist"
      className={`inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 w-full overflow-hidden ${className}`}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={isActive}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1 ${py} ${px} rounded-lg ${text} font-medium transition-all ${
              tokens.focusRing
            } ${
              isActive
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span className="truncate">{opt.label}</span>
            {opt.badge !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold leading-none shrink-0 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
