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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-[390px] rounded-t-3xl sm:rounded-3xl border border-slate-100 p-5 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-800 font-bold text-sm flex items-center justify-center font-display">
              {household.room}
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 leading-tight">
                {household.residentName}
              </h3>
              <p className="text-xs text-slate-400">
                Phòng {household.room} · Tập thể TNXK
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contact Strip */}
        <div className="mt-3.5 flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-2xl">
          <div className="text-xs">
            <span className="text-slate-400 block">Điện thoại</span>
            <span className="font-semibold text-slate-800">{household.phone || 'Chưa lưu SĐT'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenRemind(household)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-2xs"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>Gửi tin Zalo</span>
            </button>
          </div>
        </div>

        {/* Money Breakdown Details */}
        <div className="mt-3 bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 uppercase tracking-wide">
            <span>Chi tiết thu Tháng 08/2026</span>
            {isPaid ? (
              <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
                Đã thu đủ
              </span>
            ) : household.status === 'partial' ? (
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-bold">
                Còn thiếu {formatCurrency(household.remainingAmount)}
              </span>
            ) : (
              <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full font-bold">
                Chưa đóng
              </span>
            )}
          </div>

          <div className="space-y-2 text-xs divide-y divide-slate-200/60">
            {/* Water Fee */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-800 font-semibold block">Tiền nước sinh hoạt</span>
                <span className="text-[11px] text-slate-400">
                  {household.waterRecorded
                    ? `${household.waterPrevious} → ${household.waterCurrent} (${household.waterUsage} m³ × 12k)`
                    : 'Chưa chốt số nước'}
                </span>
              </div>
              <span className="font-bold text-slate-900 font-display">
                {household.waterUsage
                  ? formatCurrency(household.waterUsage * 12000)
                  : '0đ'}
              </span>
            </div>

            {/* Sanitation & Trash */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-800 font-semibold block">Phí rác & vệ sinh xóm</span>
                <span className="text-[11px] text-slate-400">Định kỳ hàng tháng</span>
              </div>
              <span className="font-bold text-slate-900 font-display">50.000đ</span>
            </div>

            {/* Common electricity */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-800 font-semibold block">Đèn cầu thang & sân chung</span>
                <span className="text-[11px] text-slate-400">Bổ đầu hộ (30k/hộ)</span>
              </div>
              <span className="font-bold text-slate-900 font-display">30.000đ</span>
            </div>

            {/* Already paid part if any */}
            {household.amountPaid > 0 && (
              <div className="pt-2 flex items-center justify-between text-emerald-700">
                <span className="font-medium">Đã gửi trước</span>
                <span className="font-bold font-display">-{formatCurrency(household.amountPaid)}</span>
              </div>
            )}
          </div>

          {/* Total Row */}
          <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
            <span className="font-bold text-xs text-slate-700 uppercase tracking-wider">CẦN THU THÁNG NÀY</span>
            <span className="font-bold text-lg text-rose-600 font-display tabular-nums">
              {formatCurrency(household.remainingAmount)}
            </span>
          </div>
        </div>

        {/* Action Button */}
        <div className="mt-4 space-y-2">
          {!isPaid ? (
            <button
              type="button"
              onClick={() => {
                onMarkPaid(household.id);
                onClose();
              }}
              className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-98 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>Xác nhận đã thu {formatCurrency(household.remainingAmount)}</span>
            </button>
          ) : (
            <div className="py-2.5 text-center text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-xl flex items-center justify-center gap-1.5">
              <CheckCheck className="w-4 h-4" />
              <span>Hộ này đã hoàn thành tiền tháng 08</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
