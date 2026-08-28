import React from 'react';
import { Calendar, ChevronDown, CheckCircle2, AlertCircle } from 'lucide-react';

interface HeaderProps {
  communityName: string;
  period: string;
  totalNeeded: number;
  onPeriodClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  communityName,
  period,
  totalNeeded,
  onPeriodClick,
}) => {
  return (
    <header className="px-6 pt-2 pb-2">
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[10px] uppercase tracking-widest font-bold text-emerald-600 font-display">
              Trưởng Thôn
            </span>
            <span className="text-[10px] font-medium text-slate-400">
              · Lo việc chung cho gọn
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 leading-tight tracking-tight">
            {communityName}
          </h1>
          {totalNeeded > 0 ? (
            <div className="flex items-center gap-1.5 mt-1.5 text-xs font-medium text-amber-600">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span>Còn {totalNeeded} việc cần chốt tháng này</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 mt-1.5 text-xs font-medium text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã hoàn tất mọi việc tháng này</span>
            </div>
          )}
        </div>

        {/* Compact Period Badge */}
        <div className="text-right">
          <button
            onClick={onPeriodClick}
            type="button"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200/80 hover:bg-slate-100 text-xs font-medium text-slate-500 uppercase transition-colors active:scale-95 shadow-2xs"
            title="Chọn kỳ thu chi"
          >
            <Calendar className="w-3 h-3 text-slate-400" />
            <span className="font-semibold text-[11px]">{period}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>
        </div>
      </div>
    </header>
  );
};

