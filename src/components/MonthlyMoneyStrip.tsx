import React from 'react';
import { formatCurrency } from '../data/mockData';

interface MonthlyMoneyStripProps {
  totalCollected: number;
  totalRemaining: number;
  paidCount: number;
  unpaidCount: number;
  totalHouseholds: number;
  onOpenLedger?: () => void;
}

export const MonthlyMoneyStrip: React.FC<MonthlyMoneyStripProps> = ({
  totalCollected,
  totalRemaining,
  paidCount,
  unpaidCount,
  totalHouseholds,
  onOpenLedger,
}) => {
  const totalBill = totalCollected + totalRemaining;
  const percentage = Math.round((totalCollected / (totalBill || 1)) * 100);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Tiền tháng này
        </h2>
        {onOpenLedger && (
          <button
            type="button"
            onClick={onOpenLedger}
            className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer transition-colors"
          >
            Xem sổ chi tiết →
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs">
        <div className="grid grid-cols-2 gap-4">
          {/* ĐÃ THU */}
          <div>
            <span className="text-xs text-slate-500 block">Đã thu ({paidCount}/{totalHouseholds} hộ)</span>
            <p className="text-lg sm:text-xl font-semibold text-slate-900 font-display tabular-nums mt-0.5">
              {formatCurrency(totalCollected)}
            </p>
          </div>

          {/* CÒN LẠI */}
          <div>
            <span className="text-xs text-slate-500 block">Còn lại ({unpaidCount} hộ)</span>
            <p className="text-lg sm:text-xl font-semibold text-slate-900 font-display tabular-nums mt-0.5">
              {formatCurrency(totalRemaining)}
            </p>
          </div>
        </div>

        {/* Quiet single progress track */}
        <div className="mt-3 pt-3 border-t border-slate-200/60 flex items-center gap-3">
          <div className="flex-1 bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-emerald-600 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${percentage}%` }}
            />
          </div>
          <span className="text-xs text-slate-500 font-medium shrink-0">
            {percentage}% đã thu
          </span>
        </div>
      </div>
    </section>
  );
};

