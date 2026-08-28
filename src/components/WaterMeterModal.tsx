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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-[390px] rounded-t-3xl sm:rounded-3xl border border-slate-100 p-5 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Droplet className="w-4 h-4 fill-emerald-600" />
            </div>
            <div>
              <h3 className="font-bold text-[15px] text-slate-900">
                Ghi Nhanh Số Nước
              </h3>
              <p className="text-[11px] text-slate-400">
                Còn {unrecordedHouseholds.length} hộ chưa ghi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {unrecordedHouseholds.length === 0 ? (
          <div className="py-8 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center mb-3">
              <Check className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-slate-900">
              Đã ghi đủ tất cả các hộ!
            </h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Không còn đồng hồ nước nào cần ghi trong tháng 08/2026.
            </p>
            <button
              onClick={onClose}
              type="button"
              className="w-full py-3 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
            >
              Đóng lại
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Household Banner */}
            <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between shadow-xs">
              <div>
                <div className="text-[10px] text-emerald-400 uppercase font-bold tracking-wider">
                  Hộ thứ {currentIndex + 1} / {unrecordedHouseholds.length}
                </div>
                <div className="text-lg font-bold tracking-tight mt-0.5">
                  Phòng {currentHousehold?.room} · {currentHousehold?.residentName}
                </div>
                {currentHousehold?.note && (
                  <div className="text-xs text-slate-300 mt-1 italic">
                    📍 {currentHousehold.note}
                  </div>
                )}
              </div>
              <div className="w-11 h-11 rounded-full bg-slate-800 flex items-center justify-center text-base font-bold font-display text-white border border-slate-700">
                {currentHousehold?.room}
              </div>
            </div>

            {/* Reading Input Dial */}
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2 font-medium">
                <span>Số tháng trước: <strong className="text-slate-900 font-bold font-display">{prevNumber} m³</strong></span>
                <span>Đơn giá: 12.000đ/m³</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAdjust(-1)}
                  className="w-11 h-12 rounded-xl bg-white hover:bg-slate-200 border border-slate-200 text-slate-800 font-bold text-xl active:scale-95 transition-all cursor-pointer"
                >
                  -
                </button>
                <div className="flex-1 relative">
                  <input
                    type="number"
                    value={readingInput}
                    onChange={(e) => setReadingInput(e.target.value)}
                    className="w-full text-center py-2 text-2xl font-bold font-display text-slate-900 bg-white border border-slate-200 focus:border-emerald-600 rounded-xl outline-none"
                    placeholder={String(prevNumber)}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    m³
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdjust(1)}
                  className="w-11 h-12 rounded-xl bg-white hover:bg-slate-200 border border-slate-200 text-slate-800 font-bold text-xl active:scale-95 transition-all cursor-pointer"
                >
                  +
                </button>
              </div>

              {/* Realtime calculation */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Tiêu thụ: <strong className="text-slate-900 font-bold">+{usage} m³</strong>
                </span>
                <span className="text-emerald-700 font-bold text-sm font-display">
                  = {new Intl.NumberFormat('vi-VN').format(estimatedCost)}đ
                </span>
              </div>
            </div>

            {/* Quick action button */}
            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>Lưu & Ghi hộ tiếp theo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

