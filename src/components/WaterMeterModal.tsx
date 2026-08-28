import React, { useState, useEffect } from 'react';
import { Droplet, Check, ArrowRight, Minus, Plus } from 'lucide-react';
import { Household } from '../types';
import { Button, Modal, EmptyState, formatVND, tokens } from './ui';

interface WaterMeterModalProps {
  isOpen: boolean;
  onClose: () => void;
  unrecordedHouseholds: Household[];
  onSaveReading: (
    householdId: string,
    currentNumber: number,
    costPerUnit?: number
  ) => void;
}

export const WaterMeterModal: React.FC<WaterMeterModalProps> = ({
  isOpen,
  onClose,
  unrecordedHouseholds,
  onSaveReading,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  // Safe current household
  const currentHousehold =
    unrecordedHouseholds[currentIndex] || unrecordedHouseholds[0];

  const prevNumber = currentHousehold?.waterPrevious || 100;
  const [readingInput, setReadingInput] = useState<string>(String(prevNumber + 7));
  const unitRate = 12000; // 12.000đ/m3

  useEffect(() => {
    if (currentHousehold) {
      const prev = currentHousehold.waterPrevious || 100;
      setReadingInput(String(prev + 7));
    }
  }, [currentIndex, currentHousehold]);

  if (!isOpen) return null;

  const currentReadingNum = parseInt(readingInput, 10) || prevNumber;
  const usage = Math.max(0, currentReadingNum - prevNumber);
  const estimatedCost = usage * unitRate;

  const handleNext = () => {
    if (!currentHousehold) return;
    onSaveReading(currentHousehold.id, currentReadingNum, estimatedCost);
    if (currentIndex < unrecordedHouseholds.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      onClose();
    }
  };

  const handleAdjust = (delta: number) => {
    const val = (parseInt(readingInput, 10) || prevNumber) + delta;
    if (val >= prevNumber) {
      setReadingInput(String(val));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ghi số nước sạch"
      subtitle={
        unrecordedHouseholds.length > 0
          ? `Còn ${unrecordedHouseholds.length} hộ chưa ghi chỉ số`
          : undefined
      }
      icon={<Droplet className="w-4 h-4 fill-emerald-600 text-emerald-600" />}
      maxWidth="md"
    >
      {unrecordedHouseholds.length === 0 ? (
        <EmptyState
          preset="all_water_recorded"
          action={{
            label: 'Đóng lại',
            onClick: onClose,
          }}
        />
      ) : (
        <div className="space-y-4">
          {/* Household Context Card */}
          <div className="bg-slate-50 border border-slate-200/80 p-3.5 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">
                Tiến độ: Hộ {currentIndex + 1} / {unrecordedHouseholds.length}
              </div>
              <div className="text-sm font-bold text-slate-900 mt-0.5">
                Phòng {currentHousehold?.room} · {currentHousehold?.residentName}
              </div>
              {currentHousehold?.note && (
                <div className="text-[11px] text-slate-500 mt-0.5 italic">
                  {currentHousehold.note}
                </div>
              )}
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs font-display shrink-0">
              {currentHousehold?.room}
            </div>
          </div>

          {/* Reading Dial */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Số kỳ trước:{' '}
                <strong className="text-slate-900 font-bold">
                  {prevNumber} m³
                </strong>
              </span>
              <span className="font-medium text-emerald-800">
                12.000 đ / m³
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAdjust(-1)}
                className={`w-11 h-12 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-lg flex items-center justify-center transition-colors ${tokens.interactive} ${tokens.focusRing}`}
                aria-label="Giảm 1 m³"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex-1 relative">
                <input
                  type="number"
                  value={readingInput}
                  onChange={(e) => setReadingInput(e.target.value)}
                  className={`w-full text-center py-2.5 text-2xl font-bold font-display text-slate-900 bg-white border border-slate-200 rounded-xl outline-none transition-colors tabular-nums ${tokens.focusRing}`}
                  placeholder={String(prevNumber)}
                  aria-label="Chỉ số nước tháng này"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-600 pointer-events-none">
                  m³
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleAdjust(1)}
                className={`w-11 h-12 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-lg flex items-center justify-center transition-colors ${tokens.interactive} ${tokens.focusRing}`}
                aria-label="Tăng 1 m³"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Realtime calculation */}
            <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-xs">
              <span className="text-slate-600">
                Tiêu thụ:{' '}
                <strong className="text-slate-900 font-bold">+{usage} m³</strong>
              </span>
              <span className="text-emerald-700 font-bold text-sm tabular-nums font-display">
                = {formatVND(estimatedCost)}
              </span>
            </div>
          </div>

          {/* Action Button */}
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleNext}
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            {currentIndex < unrecordedHouseholds.length - 1
              ? 'Lưu & Ghi hộ tiếp theo'
              : 'Hoàn tất & Đóng'}
          </Button>
        </div>
      )}
    </Modal>
  );
};
