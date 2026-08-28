import React from 'react';
import { X, MessageSquare, Check, CheckCheck } from 'lucide-react';
import { Household } from '../types';
import { formatCurrency } from '../data/mockData';

interface HouseholdDetailSheetProps {
  household: Household | null;
  onClose: () => void;
  onMarkPaid: (householdId: string) => void;
  onOpenRemind: (household: Household) => void;
}

export const HouseholdDetailSheet: React.FC<HouseholdDetailSheetProps> = ({
  household,
  onClose,
  onMarkPaid,
  onOpenRemind,
}) => {
  if (!household) return null;

  const isPaid = household.status === 'paid';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xl relative max-h-[90vh] overflow-y-auto">
        {/* Mobile Drag Handle */}
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-800 font-bold text-sm flex items-center justify-center font-display">
              {household.room}
            </div>
            <div>
              <h3 className="font-semibold text-base text-slate-900 leading-tight">
                {household.residentName}
              </h3>
              <p className="text-xs text-slate-500">
                Phòng {household.room} · Tập thể TNXK
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contact Strip */}
        <div className="mt-3.5 flex items-center justify-between p-3 bg-slate-50 rounded-xl">
          <div className="text-xs">
            <span className="text-slate-500 block">Số điện thoại</span>
            <span className="font-medium text-slate-800 text-sm">{household.phone || 'Chưa lưu SĐT'}</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenRemind(household)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 text-xs font-medium transition-colors active:scale-95 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Gửi tin Zalo</span>
          </button>
        </div>

        {/* Money Breakdown Details */}
        <div className="mt-3.5 bg-slate-50 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wide">
            <span>Chi tiết thu tháng này</span>
            {isPaid ? (
              <span className="text-emerald-700 font-medium normal-case">
                Đã thu đủ
              </span>
            ) : household.status === 'partial' ? (
              <span className="text-amber-700 font-medium normal-case">
                Còn thiếu {formatCurrency(household.remainingAmount)}
              </span>
            ) : (
              <span className="text-rose-600 font-medium normal-case">
                Chưa nộp
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs divide-y divide-slate-200/60">
            {/* Water Fee */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-800 font-medium block">Tiền nước sinh hoạt</span>
                <span className="text-xs text-slate-500">
                  {household.waterRecorded
                    ? `${household.waterPrevious} → ${household.waterCurrent} (${household.waterUsage} m³ × 12k)`
                    : 'Chưa chốt số nước'}
                </span>
              </div>
              <span className="font-semibold text-slate-900 text-sm font-display tabular-nums">
                {household.waterUsage
                  ? formatCurrency(household.waterUsage * 12000)
                  : '0đ'}
              </span>
            </div>

            {/* Sanitation & Trash */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-800 font-medium block">Phí rác & vệ sinh xóm</span>
                <span className="text-xs text-slate-500">Định kỳ hàng tháng</span>
              </div>
              <span className="font-semibold text-slate-900 text-sm font-display tabular-nums">50.000đ</span>
            </div>

            {/* Common electricity */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-800 font-medium block">Đèn sân & cầu thang</span>
                <span className="text-xs text-slate-500">Bổ đầu hộ (30k/hộ)</span>
              </div>
              <span className="font-semibold text-slate-900 text-sm font-display tabular-nums">30.000đ</span>
            </div>

            {/* Already paid part if any */}
            {household.amountPaid > 0 && (
              <div className="pt-2 flex items-center justify-between text-emerald-700">
                <span className="font-medium">Đã nộp trước</span>
                <span className="font-semibold text-sm font-display tabular-nums">-{formatCurrency(household.amountPaid)}</span>
              </div>
            )}
          </div>

          {/* Total Row */}
          <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Cần thu</span>
            <span className="font-bold text-xl text-slate-900 font-display tabular-nums">
              {formatCurrency(household.remainingAmount)}
            </span>
          </div>
        </div>

        {/* Action Button */}
        <div className="mt-4">
          {!isPaid ? (
            <button
              type="button"
              onClick={() => {
                onMarkPaid(household.id);
                onClose();
              }}
              className="w-full py-3 rounded-lg bg-slate-900 hover:bg-slate-800 active:scale-98 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>Xác nhận đã thu {formatCurrency(household.remainingAmount)}</span>
            </button>
          ) : (
            <div className="py-2.5 text-center text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg flex items-center justify-center gap-1.5">
              <CheckCheck className="w-4 h-4" />
              <span>Hộ này đã hoàn thành tiền tháng này</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
