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
    <section className="px-6">
      <div className="grid grid-cols-2 gap-3">
        {/* ĐÃ THU */}
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            Đã Thu
          </p>
          <p className="text-lg font-bold text-slate-800 font-display tabular-nums">
            {formatCurrency(totalCollected)}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            {paidCount}/{totalHouseholds} hộ ({percentage}%)
          </p>
        </div>

        {/* CÒN LẠI */}
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 shadow-2xs">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            Còn Lại
          </p>
          <p className="text-lg font-bold text-rose-600 font-display tabular-nums">
            {formatCurrency(totalRemaining)}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            {unpaidCount} hộ chưa đóng
          </p>
        </div>
      </div>
    </section>
  );
};

