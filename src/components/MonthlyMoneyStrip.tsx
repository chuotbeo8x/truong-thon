import React from 'react';
import { Wallet } from 'lucide-react';
import { formatVND } from '../utils/format';

interface MonthlyMoneyStripProps {
  openingBalance: number;
  totalCollected: number;
  totalRemaining: number;
  totalExpenses: number;
  closingBalance: number;
  paidCount: number;
  unpaidCount: number;
  totalHouseholds: number;
  onOpenLedger?: () => void;
  onOpenExpenses?: () => void;
}

export const MonthlyMoneyStrip: React.FC<MonthlyMoneyStripProps> = ({
  openingBalance,
  totalCollected,
  totalRemaining,
  totalExpenses,
  closingBalance,
  paidCount,
  unpaidCount,
  totalHouseholds,
  onOpenLedger,
  onOpenExpenses,
}) => {
  const totalBill = totalCollected + totalRemaining;
  const percentage =
    totalBill > 0 ? Math.min(100, Math.round((totalCollected / totalBill) * 100)) : 0;

  return (
    <section>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Tiền & Quỹ tháng này
        </h2>
        {onOpenLedger && (
          <button
            type="button"
            onClick={onOpenLedger}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer transition-colors"
          >
            Xem sổ chi tiết →
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="text-xs text-slate-500 block">
              Đã thu ({paidCount}/{totalHouseholds} hộ)
            </span>
            <p className="text-lg sm:text-xl font-semibold text-emerald-700 font-display tabular-nums mt-0.5">
              {formatVND(totalCollected)}
            </p>
          </div>

          <div>
            <span className="text-xs text-slate-500 block">
              Còn lại ({unpaidCount} hộ)
            </span>
            <p className="text-lg sm:text-xl font-semibold text-slate-900 font-display tabular-nums mt-0.5">
              {formatVND(totalRemaining)}
            </p>
          </div>
        </div>

        {/* Progress track */}
        <div className="mt-3 pt-3 border-t border-slate-200/60 flex items-center gap-3">
          <div className="flex-1 bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-emerald-600 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${percentage}%` }}
            />
          </div>
          <span className="text-xs text-slate-500 font-medium shrink-0 tabular-nums">
            {percentage}% đã thu
          </span>
        </div>

        {/* Fund Cashbook Strip: Opening + Collected - Expenses = Closing */}
        <div className="mt-3 pt-3 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-slate-500">
              Đầu kỳ:{' '}
              <strong className="text-slate-800 font-semibold tabular-nums">
                {formatVND(openingBalance)}
              </strong>
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500">
              Đã chi:{' '}
              <strong className="text-rose-700 font-semibold tabular-nums">
                -{formatVND(totalExpenses)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-600">
              Tồn quỹ:{' '}
              <strong
                className={`font-bold font-display tabular-nums ${
                  closingBalance >= 0 ? 'text-slate-900' : 'text-rose-700'
                }`}
              >
                {formatVND(closingBalance)}
              </strong>
            </span>
            {onOpenExpenses && (
              <button
                type="button"
                onClick={onOpenExpenses}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
              >
                <Wallet className="w-3 h-3 text-slate-500" />
                <span>Sổ chi</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
