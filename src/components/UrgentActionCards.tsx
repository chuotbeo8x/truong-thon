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
    <section className="px-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          Cần Làm
        </h3>
        <span className="text-[11px] font-semibold text-slate-400">
          {waterNeededCount + unpaidHouseholdsCount} việc chờ xử lý
        </span>
      </div>

      <div className="space-y-3">
        {/* Task 1: Ghi số nước */}
        {waterNeededCount > 0 ? (
          <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex justify-between items-center shadow-sm">
            <div>
              <p className="text-sm font-semibold text-emerald-900">
                {waterNeededCount} nhà chưa ghi nước
              </p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Còn {waterTotal - waterNeededCount}/{waterTotal} hộ đã xong
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWaterModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold active:scale-95 transition-transform shadow-xs cursor-pointer shrink-0"
            >
              Ghi tiếp
            </button>
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <p className="text-xs font-semibold text-slate-700">
                Đã chốt đủ 42/42 số nước tháng này
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWaterModal}
              className="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline"
            >
              Xem lại
            </button>
          </div>
        )}

        {/* Task 2: Tiền chưa đóng */}
        {unpaidHouseholdsCount > 0 ? (
          <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex justify-between items-center shadow-sm">
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {unpaidHouseholdsCount} nhà chưa đóng tiền
              </p>
              <p className="text-[16px] font-bold text-amber-900 font-display tabular-nums mt-0.5">
                {formatCurrency(remainingAmount)}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenUnpaidList}
              className="bg-amber-600 hover:bg-amber-700 text-white px-5 py-2 rounded-xl text-xs font-bold active:scale-95 transition-transform shadow-xs cursor-pointer shrink-0"
            >
              Xem
            </button>
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <p className="text-xs font-semibold text-slate-700">
                Đã thu đủ 100% tiền chung tháng này
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

