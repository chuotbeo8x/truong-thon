import React, { useState } from 'react';
import { X, Droplet, Check, ArrowRight } from 'lucide-react';
import { Household } from '../types';

interface WaterMeterModalProps {
  isOpen: boolean;
  onClose: () => void;
  unrecordedHouseholds: Household[];
  onSaveReading: (householdId: string, currentNumber: number, costPerUnit?: number) => void;
}

export const WaterMeterModal: React.FC<WaterMeterModalProps> = ({
  isOpen,
  onClose,
  unrecordedHouseholds,
  onSaveReading,
}) => {
  if (!isOpen) return null;

  const [currentIndex, setCurrentIndex] = useState(0);
  const currentHousehold = unrecordedHouseholds[currentIndex] || unrecordedHouseholds[0];

  const prevNumber = currentHousehold?.waterPrevious || 100;
  const [readingInput, setReadingInput] = useState<string>(String(prevNumber + 7));
  const unitRate = 12000; // 12.000đ/m3

  const currentReadingNum = parseInt(readingInput, 10) || prevNumber;
  const usage = Math.max(0, currentReadingNum - prevNumber);
  const estimatedCost = usage * unitRate;

  const handleNext = () => {
    if (!currentHousehold) return;
    onSaveReading(currentHousehold.id, currentReadingNum, estimatedCost);
    if (currentIndex < unrecordedHouseholds.length - 1) {
      const nextH = unrecordedHouseholds[currentIndex + 1];
      const nextPrev = nextH.waterPrevious || 100;
      setReadingInput(String(nextPrev + 8));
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xl relative max-h-[90vh] overflow-y-auto">
        {/* Mobile Drag Handle */}
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Droplet className="w-4 h-4 fill-emerald-600 text-emerald-600" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-slate-900">
                Ghi số nước
              </h3>
              <p className="text-xs text-slate-500">
                Còn {unrecordedHouseholds.length} hộ chưa ghi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {unrecordedHouseholds.length === 0 ? (
          <div className="py-8 text-center">
            <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-3">
              <Check className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-semibold text-slate-900">
              Đã ghi đủ tất cả các hộ
            </h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Không còn đồng hồ nước nào cần ghi trong tháng này.
            </p>
            <button
              onClick={onClose}
              type="button"
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs cursor-pointer"
            >
              Đóng
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Household Banner */}
            <div className="bg-slate-50 p-4 rounded-xl flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">
                  Hộ {currentIndex + 1} / {unrecordedHouseholds.length}
                </div>
                <div className="text-base font-semibold text-slate-900 mt-0.5">
                  Phòng {currentHousehold?.room} · {currentHousehold?.residentName}
                </div>
                {currentHousehold?.note && (
                  <div className="text-xs text-slate-500 mt-0.5">
                    {currentHousehold.note}
                  </div>
                )}
              </div>
              <div className="w-10 h-10 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-sm font-semibold text-slate-800 font-display">
                {currentHousehold?.room}
              </div>
            </div>

            {/* Reading Input Dial */}
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                <span>Số tháng trước: <strong className="text-slate-800 font-semibold">{prevNumber} m³</strong></span>
                <span>12.000đ/m³</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAdjust(-1)}
                  className="w-10 h-12 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium text-xl active:scale-95 transition-colors cursor-pointer"
                >
                  -
                </button>
                <div className="flex-1 relative">
                  <input
                    type="number"
                    value={readingInput}
                    onChange={(e) => setReadingInput(e.target.value)}
                    className="w-full text-center py-2 text-2xl font-bold font-display text-slate-900 bg-white border border-slate-200 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/20 rounded-lg outline-none transition-all"
                    placeholder={String(prevNumber)}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    m³
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdjust(1)}
                  className="w-10 h-12 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium text-xl active:scale-95 transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>

              {/* Realtime calculation */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Tiêu thụ: <strong className="text-slate-800 font-semibold">+{usage} m³</strong>
                </span>
                <span className="text-emerald-700 font-semibold text-sm font-display">
                  = {new Intl.NumberFormat('vi-VN').format(estimatedCost)}đ
                </span>
              </div>
            </div>

            {/* Quick action button */}
            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Lưu & Ghi tiếp</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

