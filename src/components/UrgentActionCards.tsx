import React from 'react';
import { Droplet, Banknote, ArrowRight, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '../data/mockData';

interface UrgentActionCardsProps {
  waterNeededCount: number;
  waterTotal: number;
  unpaidHouseholdsCount: number;
  remainingAmount: number;
  onOpenWaterModal: () => void;
  onOpenUnpaidList: () => void;
}

export const UrgentActionCards: React.FC<UrgentActionCardsProps> = ({
  waterNeededCount,
  waterTotal,
  unpaidHouseholdsCount,
  remainingAmount,
  onOpenWaterModal,
  onOpenUnpaidList,
}) => {
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Việc cần làm
        </h2>
        <span className="text-xs text-slate-500">
          {waterNeededCount + unpaidHouseholdsCount} việc
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Task 1: Ghi số nước */}
        {waterNeededCount > 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex items-center justify-between shadow-xs hover:border-slate-300 transition-all">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {waterNeededCount} hộ chưa ghi nước
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Đã ghi {waterTotal - waterNeededCount}/{waterTotal} hộ
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWaterModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-medium active:scale-95 transition-colors cursor-pointer shrink-0"
            >
              Ghi số
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex items-center justify-between text-slate-600 shadow-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <p className="text-xs font-medium text-slate-700">
                Đã đủ {waterTotal}/{waterTotal} số nước
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWaterModal}
              className="text-xs text-slate-500 hover:text-slate-800 underline cursor-pointer"
            >
              Xem lại
            </button>
          </div>
        )}

        {/* Task 2: Tiền chưa đóng */}
        {unpaidHouseholdsCount > 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex items-center justify-between shadow-xs hover:border-slate-300 transition-all">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {unpaidHouseholdsCount} hộ chưa nộp tiền
              </p>
              <p className="text-xs font-medium text-slate-600 font-display tabular-nums mt-0.5">
                Còn {formatCurrency(remainingAmount)}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenUnpaidList}
              className="bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-1.5 rounded-lg text-xs font-medium active:scale-95 transition-colors cursor-pointer shrink-0"
            >
              Xem
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex items-center gap-2 text-slate-600 shadow-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <p className="text-xs font-medium text-slate-700">
              Đã thu đủ 100% tiền chung
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

