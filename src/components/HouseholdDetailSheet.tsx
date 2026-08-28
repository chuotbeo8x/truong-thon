import React from 'react';
import { MessageSquare, Check, CheckCheck, Phone } from 'lucide-react';
import { Household } from '../types';
import { BottomSheet, StatusBadge, Button, formatVND } from './ui';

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
  const status = !household.waterRecorded ? 'pending_water' : household.status;

  return (
    <BottomSheet
      isOpen={Boolean(household)}
      onClose={onClose}
      title={`Phòng ${household.room} · ${household.residentName}`}
      subtitle="Chi tiết sổ thu chi & đồng hồ nước"
      maxHeight="max-h-[90vh]"
    >
      <div className="space-y-4">
        {/* Status & Contact Strip */}
        <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] text-slate-500 font-medium">Trạng thái:</span>
              <StatusBadge status={status} size="sm" />
            </div>
            <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>{household.phone || 'Chưa lưu SĐT'}</span>
            </div>
          </div>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => onOpenRemind(household)}
            leftIcon={<MessageSquare className="w-3.5 h-3.5 text-emerald-600" />}
          >
            Gửi Zalo
          </Button>
        </div>

        {/* Money Breakdown Details */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wide">
            <span>Chi tiết các khoản thu</span>
            <span className="font-medium text-slate-600 normal-case">
              Định mức quy định
            </span>
          </div>

          <div className="space-y-2.5 text-xs divide-y divide-slate-200/60">
            {/* Water Fee */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-900 font-semibold block">
                  Tiền nước sinh hoạt
                </span>
                <span className="text-[11px] text-slate-500">
                  {household.waterRecorded
                    ? `${household.waterPrevious} → ${household.waterCurrent} (${household.waterUsage} m³ × 12k)`
                    : 'Chưa chốt số nước'}
                </span>
              </div>
              <span className="font-bold text-slate-900 text-xs sm:text-sm font-display tabular-nums">
                {household.waterUsage
                  ? formatVND(household.waterUsage * 12000)
                  : '0 đ'}
              </span>
            </div>

            {/* Sanitation & Trash */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-900 font-semibold block">
                  Phí rác & vệ sinh xóm
                </span>
                <span className="text-[11px] text-slate-500">
                  Định kỳ hàng tháng
                </span>
              </div>
              <span className="font-bold text-slate-900 text-xs sm:text-sm font-display tabular-nums">
                50.000 đ
              </span>
            </div>

            {/* Common electricity */}
            <div className="pt-2 flex items-center justify-between">
              <div>
                <span className="text-slate-900 font-semibold block">
                  Đèn sân & cầu thang
                </span>
                <span className="text-[11px] text-slate-500">
                  Bổ đầu hộ (30k/hộ)
                </span>
              </div>
              <span className="font-bold text-slate-900 text-xs sm:text-sm font-display tabular-nums">
                30.000 đ
              </span>
            </div>

            {/* Already paid part if any */}
            {household.amountPaid > 0 && (
              <div className="pt-2 flex items-center justify-between text-emerald-800 font-medium">
                <span>Đã nộp trước</span>
                <span className="font-bold text-xs sm:text-sm font-display tabular-nums">
                  -{formatVND(household.amountPaid)}
                </span>
              </div>
            )}
          </div>

          {/* Total Row */}
          <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Cần thu
            </span>
            <span className="font-bold text-lg sm:text-xl text-slate-900 font-display tabular-nums">
              {formatVND(household.remainingAmount)}
            </span>
          </div>
        </div>

        {/* Action Button */}
        <div>
          {!isPaid ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => {
                onMarkPaid(household.id);
                onClose();
              }}
              leftIcon={<Check className="w-4 h-4 text-emerald-300" />}
            >
              Xác nhận đã thu {formatVND(household.remainingAmount)}
            </Button>
          ) : (
            <div className="py-2.5 text-center text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-center gap-1.5">
              <CheckCheck className="w-4 h-4 text-emerald-600" />
              <span>Hộ này đã hoàn thành tiền tháng này</span>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
