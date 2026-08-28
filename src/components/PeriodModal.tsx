import React from 'react';
import { X, Check } from 'lucide-react';

interface PeriodModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPeriod: string;
  onSelectPeriod: (period: string) => void;
}

export const PeriodModal: React.FC<PeriodModalProps> = ({
  isOpen,
  onClose,
  currentPeriod,
  onSelectPeriod,
}) => {
  if (!isOpen) return null;

  const periods = [
    { label: 'Tháng 08/2026', status: 'Đang diễn ra (Còn 2 việc)' },
    { label: 'Tháng 07/2026', status: 'Đã hoàn tất 100%' },
    { label: 'Tháng 06/2026', status: 'Đã hoàn tất 100%' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xl relative">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-semibold text-base text-slate-900">
            Chọn kỳ thu chi
          </h3>
          <button
            onClick={onClose}
            type="button"
            className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3.5 space-y-2">
          {periods.map((p) => {
            const isSelected = p.label === currentPeriod;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  onSelectPeriod(p.label);
                  onClose();
                }}
                className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200/80 hover:bg-slate-100/80'
                }`}
              >
                <div>
                  <div className="font-medium text-sm">{p.label}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      isSelected ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {p.status}
                  </div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

