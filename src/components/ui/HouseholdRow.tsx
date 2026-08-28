import React from 'react';
import { ChevronRight, Phone, MessageSquare, Droplet, Check } from 'lucide-react';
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
  amountDue,
  remainingAmount,
  waterUsage,
  waterRecorded,
  note,
  isSelected = false,
  onClick,
  onPrimaryAction,
  primaryActionLabel,
  primaryActionIcon,
  onCall,
  onZalo,
  className = '',
}) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={`group relative flex items-center justify-between p-3 sm:p-3.5 rounded-xl border transition-all select-none ${
        onClick ? 'cursor-pointer hover:border-slate-300 active:scale-[0.99]' : ''
      } ${
        isSelected
          ? 'border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500 shadow-xs'
          : 'border-slate-200/80 bg-white hover:bg-slate-50/50 shadow-2xs'
      } ${tokens.focusRing} ${className}`}
    >
      {/* Leading Identity & Household Details */}
      <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
        {/* Room Badge */}
        <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs font-display shrink-0 tracking-tight shadow-2xs">
          {room}
        </div>

        {/* Resident Info & Secondary Metadata */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-xs sm:text-sm text-slate-900 truncate">
              {residentName}
            </span>
            <StatusBadge status={status} size="sm" />
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 flex-wrap">
            {phone && <span>{phone}</span>}
            {phone && (waterUsage !== undefined || note) && <span>·</span>}
            {waterUsage !== undefined && (
              <span className="text-sky-700 font-medium">
                {waterUsage} m³ nước
              </span>
            )}
            {note && (
              <span className="text-slate-400 italic truncate max-w-[140px] sm:max-w-xs">
                {note}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Trailing Area: Amounts, Quick Actions & Disclosure */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Financial indicator */}
        {remainingAmount !== undefined && (
          <div className="text-right hidden xs:block">
            <div
              className={`text-xs sm:text-sm font-bold tabular-nums leading-tight ${
                remainingAmount > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {remainingAmount > 0 ? formatVND(remainingAmount) : 'Đã xong'}
            </div>
            <div className="text-[10px] text-slate-600 leading-tight">
              {remainingAmount > 0 ? 'Còn phải nộp' : 'Đã nộp đủ'}
            </div>
          </div>
        )}

        {/* Action Button (e.g. Quick pay or Quick read) */}
        {onPrimaryAction && primaryActionLabel && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrimaryAction(e);
            }}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            {primaryActionIcon}
            <span>{primaryActionLabel}</span>
          </button>
        )}

        {/* Quick Contact buttons if provided */}
        {onCall && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCall(e);
            }}
            title={`Gọi cho ${residentName}`}
            className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Disclosure arrow */}
        {onClick && (
          <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
        )}
      </div>
    </div>
  );
};
