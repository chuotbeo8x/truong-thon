import React from 'react';
import { Calendar, Check, Lock } from 'lucide-react';
import { PeriodLedger } from '../types';
import { computePeriodSummary } from '../utils/ledger';
import { formatVND } from '../utils/format';
import { Modal, tokens } from './ui';

interface PeriodModalProps {
  isOpen: boolean;
  onClose: () => void;
  periods: PeriodLedger[];
  activePeriodId: string;
  onSelectPeriod: (periodId: string) => void;
}

export const PeriodModal: React.FC<PeriodModalProps> = ({
  isOpen,
  onClose,
  periods,
  activePeriodId,
  onSelectPeriod,
}) => {
  const sortedPeriods = [...periods].sort((a, b) =>
    b.id.localeCompare(a.id)
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Chọn kỳ thu chi"
      subtitle="Sổ bộ thực tế lưu theo từng tháng"
      icon={<Calendar className="w-4 h-4" />}
      maxWidth="md"
    >
      <div className="space-y-2">
        {sortedPeriods.map((p) => {
          const isSelected = p.id === activePeriodId;
          const summary = computePeriodSummary(p);
          const isClosed = p.status === 'closed';

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onSelectPeriod(p.id);
                onClose();
              }}
              className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all ${
                tokens.interactive
              } ${tokens.focusRing} ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 text-slate-800 border-slate-200/80 hover:bg-slate-100 hover:border-slate-300'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs sm:text-sm">{p.label}</span>
                  {isClosed && (
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        isSelected
                          ? 'bg-white/15 text-slate-200'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      <Lock className="w-2.5 h-2.5" />
                      Đã chốt
                    </span>
                  )}
                </div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    isSelected
                      ? 'text-emerald-300 font-medium'
                      : 'text-slate-500'
                  }`}
                >
                  {isClosed
                    ? `Đã thu ${formatVND(summary.totalCollected)} · Tồn quỹ ${formatVND(
                        summary.closingBalance
                      )}`
                    : summary.totalActionCount > 0
                    ? `Đang mở · Còn ${summary.totalActionCount} việc · Đã thu ${formatVND(
                        summary.totalCollected
                      )}`
                    : `Đang mở · Đã hoàn thành 100% (${formatVND(
                        summary.totalCollected
                      )})`}
                </div>
              </div>
              {isSelected && (
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
