import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button, formatVND } from './ui';

interface UrgentActionCardsProps {
  waterNeededCount: number;
  waterTotal: number;
  unpaidHouseholdsCount: number;
  remainingAmount: number;
  isClosed?: boolean;
  onOpenWaterModal: () => void;
  onOpenWaterReview: () => void;
  onOpenUnpaidList: () => void;
}

export const UrgentActionCards: React.FC<UrgentActionCardsProps> = ({
  waterNeededCount,
  waterTotal,
  unpaidHouseholdsCount,
  remainingAmount,
  isClosed = false,
  onOpenWaterModal,
  onOpenWaterReview,
  onOpenUnpaidList,
}) => {
  return (
    <section>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Việc cần làm
        </h2>
        <span className="text-[11px] font-semibold text-slate-500">
          {waterNeededCount + unpaidHouseholdsCount} việc
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        {/* Task 1: Ghi số nước */}
        {waterNeededCount > 0 && !isClosed ? (
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-2 shadow-2xs hover:border-slate-300 transition-all">
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900">
                {waterNeededCount} hộ chưa ghi nước
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Đã ghi {waterTotal - waterNeededCount}/{waterTotal} hộ
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={onOpenWaterModal}>
              Ghi số
            </Button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-2 text-slate-600 shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <p className="text-xs font-semibold text-slate-700 truncate">
                {waterNeededCount === 0
                  ? `Đã đủ ${waterTotal}/${waterTotal} số nước`
                  : `Đã ghi ${waterTotal - waterNeededCount}/${waterTotal} số nước`}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWaterReview}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 underline cursor-pointer shrink-0"
            >
              {isClosed ? 'Xem lại' : 'Xem / Sửa'}
            </button>
          </div>
        )}

        {/* Task 2: Tiền chưa đóng */}
        {unpaidHouseholdsCount > 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-2 shadow-2xs hover:border-slate-300 transition-all">
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900">
                {unpaidHouseholdsCount} hộ chưa nộp tiền
              </p>
              <p className="text-xs font-semibold text-slate-600 font-display tabular-nums mt-0.5">
                Còn {formatVND(remainingAmount)}
              </p>
            </div>
            <Button variant="dark" size="sm" onClick={onOpenUnpaidList}>
              Xem
            </Button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-2 text-slate-600 shadow-2xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <p className="text-xs font-semibold text-slate-700">
                Đã thu đủ 100% tiền chung
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenUnpaidList}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer shrink-0"
            >
              Sổ thu
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
