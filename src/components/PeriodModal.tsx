import React from 'react';
import { Calendar, Check } from 'lucide-react';
import { Modal, tokens } from './ui';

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
  const periods = [
    { label: 'Tháng 08/2026', status: 'Đang diễn ra (Còn việc cần xử lý)' },
    { label: 'Tháng 07/2026', status: 'Đã hoàn tất 100% thu chi' },
    { label: 'Tháng 06/2026', status: 'Đã lưu trữ sổ bộ' },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Chọn kỳ thu chi"
      subtitle="Quản lý sổ bộ theo từng tháng"
      icon={<Calendar className="w-4 h-4" />}
      maxWidth="md"
    >
      <div className="space-y-2">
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
              className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                tokens.interactive
              } ${tokens.focusRing} ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 text-slate-800 border-slate-200/80 hover:bg-slate-100 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="font-bold text-xs sm:text-sm">{p.label}</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    isSelected ? 'text-emerald-400 font-medium' : 'text-slate-500'
                  }`}
                >
                  {p.status}
                </div>
              </div>
              {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
