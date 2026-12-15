import React from 'react';
import { ChevronRight, Phone, MessageSquare } from 'lucide-react';
import { StatusBadge, StatusType } from './StatusBadge';
import { formatVND, tokens } from './tokens';

export interface HouseholdRowProps {
  room: string;
  residentName: string;
  phone?: string;
  status: StatusType;
  amountDue?: number;
  remainingAmount?: number;
  waterUsage?: number;
  waterRecorded?: boolean;
  note?: string;
  reminderLabel?: string;
  isSelected?: boolean;
  onClick?: () => void;
  onPrimaryAction?: (e: React.MouseEvent) => void;
  primaryActionLabel?: string;
  primaryActionIcon?: React.ReactNode;
  onCall?: (e: React.MouseEvent) => void;
  onZalo?: (e: React.MouseEvent) => void;
  className?: string;
}

export const HouseholdRow: React.FC<HouseholdRowProps> = ({
  room,
  residentName,
  phone,
  status,
  remainingAmount,
  waterUsage,
  waterRecorded,
  note,
  reminderLabel,
  isSelected = false,
  onClick,
  onPrimaryAction,
  primaryActionLabel,
  primaryActionIcon,
  onCall,
  onZalo,
  className = '',
}) => {
  const hasActions = Boolean(
    (onPrimaryAction && primaryActionLabel) || onZalo || onCall
  );

  const renderFinancial = () => {
    if (status === 'exempt') {
      return (
        <div className="text-right shrink-0">
          <div className="text-xs font-semibold text-slate-500 leading-tight">
            Miễn thu
          </div>
          <div className="text-[10px] text-slate-400 leading-tight">
            Phòng trống
          </div>
        </div>
      );
    }

    if (waterRecorded === false || status === 'pending_water') {
      return (
        <div className="text-right shrink-0">
          <div className="text-xs font-semibold text-sky-700 leading-tight">
            Chờ số nước
          </div>
          <div className="text-[10px] text-slate-500 leading-tight">
            Chưa tính tiền
          </div>
        </div>
      );
    }

    if (remainingAmount === undefined) return null;

    return (
      <div className="text-right shrink-0">
        <div
          className={`text-xs sm:text-sm font-bold tabular-nums leading-tight ${
            remainingAmount > 0 ? 'text-rose-700' : 'text-emerald-700'
          }`}
        >
          {remainingAmount > 0 ? formatVND(remainingAmount) : 'Đã xong'}
        </div>
        <div className="text-[10px] text-slate-500 leading-tight">
          {remainingAmount > 0 ? 'Còn phải nộp' : 'Đã nộp đủ'}
        </div>
      </div>
    );
  };

  return (
    <div
      className={`group relative flex flex-col gap-2.5 p-3 sm:p-3.5 rounded-xl border transition-all ${
        onClick ? 'hover:border-slate-300' : ''
      } ${
        isSelected
          ? 'border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500 shadow-xs'
          : 'border-slate-200/80 bg-white hover:bg-slate-50/50 shadow-2xs'
      } ${className}`}
    >
      {/* Clickable Info + Financial Region (no nested interactive controls) */}
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={`flex items-start justify-between gap-3 min-w-0 w-full ${
          onClick
            ? `cursor-pointer rounded-lg active:scale-[0.995] transition-transform ${tokens.focusRing}`
            : ''
        }`}
      >
        <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs font-display shrink-0 tracking-tight shadow-2xs">
            {room}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-xs sm:text-sm text-slate-900">
                {residentName}
              </span>
              <StatusBadge status={status} size="sm" />
            </div>

            <div className="flex items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 mt-0.5 flex-wrap">
              {phone && <span className="whitespace-nowrap">{phone}</span>}
              {phone &&
                (waterUsage !== undefined || note || reminderLabel) && (
                  <span aria-hidden="true">·</span>
                )}
              {waterRecorded !== false && waterUsage !== undefined && (
                <span className="text-sky-700 font-medium whitespace-nowrap">
                  {waterUsage} m³
                </span>
              )}
              {reminderLabel && (
                <span className="text-emerald-700 font-medium whitespace-nowrap">
                  {reminderLabel}
                </span>
              )}
              {note && (
                <span className="text-slate-400 italic line-clamp-1">
                  {note}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Financial status — always visible and non-overlapping */}
        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          {renderFinancial()}
          {onClick && (
            <ChevronRight
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all"
            />
          )}
        </div>
      </div>

      {/* Independent Trailing Actions */}
      {hasActions && (
        <div className="flex items-center justify-end gap-1.5 shrink-0 pt-2 border-t border-slate-100">
          {onPrimaryAction && primaryActionLabel && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer min-h-[32px] ${tokens.focusRing}`}
            >
              {primaryActionIcon}
              <span>{primaryActionLabel}</span>
            </button>
          )}

          {onZalo && (
            <button
              type="button"
              onClick={onZalo}
              title={`Nhắc phí Zalo cho ${residentName}`}
              aria-label={`Nhắc phí Zalo cho ${residentName}`}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 text-slate-600 hover:text-emerald-700 text-[11px] font-medium transition-colors cursor-pointer min-h-[32px] ${tokens.focusRing}`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Zalo</span>
            </button>
          )}

          {onCall && (
            <button
              type="button"
              onClick={onCall}
              title={`Gọi điện cho ${residentName}`}
              aria-label={`Gọi điện cho ${residentName}`}
              className={`w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer ${tokens.focusRing}`}
            >
              <Phone className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
