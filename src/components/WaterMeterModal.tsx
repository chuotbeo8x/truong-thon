import React, { useState, useEffect, useMemo } from 'react';
import {
  Droplet,
  ArrowRight,
  ArrowLeft,
  Minus,
  Plus,
  Check,
  SkipForward,
  AlertCircle,
} from 'lucide-react';
import { FeeConfig, Household } from '../types';
import {
  computeHouseholdBreakdown,
  detectWaterAnomaly,
} from '../utils/ledger';
import { formatVND } from '../utils/format';
import {
  Button,
  Modal,
  EmptyState,
  Alert,
  Select,
  tokens,
} from './ui';

interface WaterMeterModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'record' | 'review';
  initialHouseholdId?: string;
  households: Household[];
  feeConfig: FeeConfig;
  isClosed?: boolean;
  onSwitchMode?: (mode: 'record' | 'review') => void;
  onSaveReading: (householdId: string, currentNumber: number) => void;
}

export const WaterMeterModal: React.FC<WaterMeterModalProps> = ({
  isOpen,
  onClose,
  mode,
  initialHouseholdId,
  households,
  feeConfig,
  isClosed = false,
  onSwitchMode,
  onSaveReading,
}) => {
  const targetHouseholds = useMemo(() => {
    const active = households
      .filter((h) => h.active)
      .sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
    return mode === 'record'
      ? active.filter((h) => !h.waterRecorded)
      : active;
  }, [households, mode]);

  const [activeHouseholdId, setActiveHouseholdId] = useState<string | null>(null);
  const [readingInput, setReadingInput] = useState<string>('');
  const [inputError, setInputError] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string>('');

  // Sync active household when modal opens or mode/initialHouseholdId changes
  useEffect(() => {
    if (!isOpen) return;
    setSavedNotice('');
    setInputError('');
    if (
      initialHouseholdId &&
      targetHouseholds.some((h) => h.id === initialHouseholdId)
    ) {
      setActiveHouseholdId(initialHouseholdId);
    } else {
      setActiveHouseholdId(targetHouseholds[0]?.id ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialHouseholdId, mode]);

  // Fallback if activeHouseholdId disappeared from targetHouseholds
  const currentIndex = useMemo(() => {
    if (targetHouseholds.length === 0) return -1;
    const idx = targetHouseholds.findIndex((h) => h.id === activeHouseholdId);
    return idx >= 0 ? idx : 0;
  }, [targetHouseholds, activeHouseholdId]);

  const currentHousehold =
    currentIndex >= 0 ? targetHouseholds[currentIndex] : undefined;

  // Populate input whenever currentHousehold changes
  useEffect(() => {
    if (!currentHousehold) return;
    setInputError('');
    if (
      currentHousehold.waterRecorded &&
      currentHousehold.waterCurrent !== undefined
    ) {
      setReadingInput(String(currentHousehold.waterCurrent));
    } else {
      setReadingInput('');
    }
  }, [
    currentHousehold?.id,
    currentHousehold?.waterRecorded,
    currentHousehold?.waterCurrent,
  ]);

  if (!isOpen) return null;

  const prevNumber = currentHousehold?.waterPrevious ?? 0;
  const trimmed = readingInput.trim();
  const isDigitsOnly = /^\d+$/.test(trimmed);
  const parsedReading = isDigitsOnly ? Number(trimmed) : NaN;
  const hasValidNum = Number.isInteger(parsedReading) && parsedReading >= prevNumber;
  const usage = hasValidNum ? parsedReading - prevNumber : 0;
  const waterCost = usage * feeConfig.waterPricePerM3;

  const previewBreakdown = currentHousehold
    ? computeHouseholdBreakdown(
        {
          ...currentHousehold,
          waterRecorded: true,
          waterCurrent: hasValidNum ? parsedReading : prevNumber,
          waterUsage: usage,
        },
        feeConfig
      )
    : null;

  const anomaly = hasValidNum
    ? detectWaterAnomaly(usage, currentHousehold?.waterAveragePrev)
    : { isAnomaly: false };

  const handleAdjust = (delta: number) => {
    if (isClosed) return;
    const base = isDigitsOnly ? parsedReading : prevNumber;
    const nextVal = Math.max(prevNumber, base + delta);
    setReadingInput(String(nextVal));
    setInputError('');
    setSavedNotice('');
  };

  const handleQuickPreset = (deltaFromPrev: number) => {
    if (isClosed) return;
    setReadingInput(String(prevNumber + deltaFromPrev));
    setInputError('');
    setSavedNotice('');
  };

  const handleNavigate = (step: -1 | 1) => {
    if (targetHouseholds.length <= 1 || currentIndex < 0) return;
    const nextIdx =
      (currentIndex + step + targetHouseholds.length) % targetHouseholds.length;
    setActiveHouseholdId(targetHouseholds[nextIdx].id);
    setSavedNotice('');
  };

  const handleSave = () => {
    if (!currentHousehold || isClosed) return;

    if (!trimmed || !isDigitsOnly) {
      setInputError('Vui lòng nhập chỉ số nước hiện tại (số nguyên)');
      return;
    }

    if (parsedReading < prevNumber) {
      setInputError(
        `Chỉ số mới (${parsedReading}) không được nhỏ hơn số kỳ trước (${prevNumber})`
      );
      return;
    }

    // Compute next household BEFORE state updates remove the current one in 'record' mode
    const nextCandidate =
      mode === 'record'
        ? targetHouseholds
            .slice(currentIndex + 1)
            .find((h) => h.id !== currentHousehold.id) ||
          targetHouseholds
            .slice(0, currentIndex)
            .find((h) => h.id !== currentHousehold.id)
        : undefined;

    onSaveReading(currentHousehold.id, parsedReading);

    if (mode === 'record') {
      if (nextCandidate) {
        setActiveHouseholdId(nextCandidate.id);
      } else {
        onClose();
      }
    } else {
      setSavedNotice(`Đã cập nhật số nước phòng ${currentHousehold.room}`);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        mode === 'record'
          ? 'Ghi số nước sạch'
          : isClosed
          ? 'Xem lại chỉ số nước'
          : 'Xem & Sửa chỉ số nước'
      }
      subtitle={
        targetHouseholds.length > 0
          ? mode === 'record'
            ? `Còn ${targetHouseholds.length} hộ chưa ghi chỉ số`
            : `${targetHouseholds.length} hộ đang sinh hoạt`
          : undefined
      }
      icon={<Droplet className="w-4 h-4 fill-emerald-600 text-emerald-600" />}
      maxWidth="md"
    >
      {targetHouseholds.length === 0 || !currentHousehold ? (
        <EmptyState
          preset="all_water_recorded"
          action={
            onSwitchMode
              ? {
                  label: 'Xem / Sửa lại số đã ghi',
                  onClick: () => onSwitchMode('review'),
                }
              : {
                  label: 'Đóng lại',
                  onClick: onClose,
                }
          }
          secondaryAction={
            onSwitchMode
              ? {
                  label: 'Đóng lại',
                  onClick: onClose,
                }
              : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Quick room selector in review mode or when multiple rooms exist */}
          {targetHouseholds.length > 1 && (
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Select
                  aria-label="Chọn phòng"
                  value={currentHousehold.id}
                  onChange={(e) => {
                    setActiveHouseholdId(e.target.value);
                    setSavedNotice('');
                  }}
                  options={targetHouseholds.map((h) => ({
                    value: h.id,
                    label: `Phòng ${h.room} — ${h.residentName}${
                      h.waterRecorded && h.waterCurrent !== undefined
                        ? ` (${h.waterCurrent} m³)`
                        : ' (Chưa ghi)'
                    }`,
                  }))}
                />
              </div>
              {onSwitchMode && mode === 'review' && !isClosed && (
                <button
                  type="button"
                  onClick={() => onSwitchMode('record')}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap underline cursor-pointer px-1"
                >
                  Hộ chưa ghi
                </button>
              )}
            </div>
          )}

          {/* Household Context Card */}
          <div className="bg-slate-50 border border-slate-200/80 p-3.5 rounded-xl flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">
                {mode === 'record'
                  ? `Còn lại ${currentIndex + 1} / ${targetHouseholds.length}`
                  : `Phòng ${currentIndex + 1} / ${targetHouseholds.length}`}
              </div>
              <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                Phòng {currentHousehold.room} · {currentHousehold.residentName}
              </div>
              {currentHousehold.note && (
                <div className="text-[11px] text-slate-500 mt-0.5 italic">
                  {currentHousehold.note}
                </div>
              )}
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs font-display shrink-0">
              {currentHousehold.room}
            </div>
          </div>

          {/* Reading Dial */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Số kỳ trước:{' '}
                <strong className="text-slate-900 font-bold tabular-nums">
                  {prevNumber} m³
                </strong>
              </span>
              <span className="font-medium text-emerald-800 tabular-nums">
                {formatVND(feeConfig.waterPricePerM3)} / m³
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isClosed}
                onClick={() => handleAdjust(-1)}
                className={`w-11 h-12 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-lg flex items-center justify-center transition-colors disabled:opacity-50 ${tokens.interactive} ${tokens.focusRing}`}
                aria-label="Giảm 1 m³"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex-1 relative">
                <input
                  type="number"
                  inputMode="numeric"
                  min={prevNumber}
                  disabled={isClosed}
                  value={readingInput}
                  onChange={(e) => {
                    setReadingInput(e.target.value);
                    setInputError('');
                    setSavedNotice('');
                  }}
                  className={`w-full text-center py-2.5 pr-9 pl-3 text-2xl font-bold font-display text-slate-900 bg-white border rounded-xl outline-none transition-colors tabular-nums disabled:bg-slate-100 ${
                    inputError
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus-visible:border-emerald-600'
                  } ${tokens.focusRing}`}
                  placeholder={`>= ${prevNumber}`}
                  aria-label="Chỉ số nước tháng này"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 pointer-events-none">
                  m³
                </span>
              </div>

              <button
                type="button"
                disabled={isClosed}
                onClick={() => handleAdjust(1)}
                className={`w-11 h-12 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-lg flex items-center justify-center transition-colors disabled:opacity-50 ${tokens.interactive} ${tokens.focusRing}`}
                aria-label="Tăng 1 m³"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Quick field presets */}
            {!isClosed && (
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-500">Chọn nhanh:</span>
                <div className="flex items-center gap-1.5">
                  {[
                    { label: `Không đổi (${prevNumber})`, delta: 0 },
                    { label: '+5 m³', delta: 5 },
                    { label: '+10 m³', delta: 10 },
                    { label: '+15 m³', delta: 15 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleQuickPreset(preset.delta)}
                      className="px-2 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-medium text-slate-700 hover:text-emerald-800 transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Field error */}
            {inputError && (
              <div
                role="alert"
                className="flex items-center gap-1.5 text-xs text-rose-600 font-medium tt-fade-in"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{inputError}</span>
              </div>
            )}

            {/* Realtime calculation */}
            <div className="pt-2.5 border-t border-slate-200/80 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">
                  Tiêu thụ:{' '}
                  <strong className="text-slate-900 font-bold tabular-nums">
                    {hasValidNum ? `+${usage} m³` : '—'}
                  </strong>
                </span>
                <span className="text-emerald-700 font-bold text-sm tabular-nums font-display">
                  {hasValidNum ? `= ${formatVND(waterCost)}` : 'Nhập chỉ số'}
                </span>
              </div>
              {hasValidNum && previewBreakdown && (
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Tổng hóa đơn tháng (gồm phí chung)</span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {formatVND(previewBreakdown.amountDue)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Anomaly warning */}
          {anomaly.isAnomaly && anomaly.reason && (
            <Alert variant="warning" title="Cảnh báo chỉ số nước tăng cao">
              {anomaly.reason}
            </Alert>
          )}

          {/* Saved notice in review mode */}
          {savedNotice && (
            <Alert variant="success">
              {savedNotice}
            </Alert>
          )}

          {/* Action Buttons */}
          <div className="space-y-2">
            {!isClosed && (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handleSave}
                leftIcon={
                  mode === 'review' ? <Check className="w-4 h-4" /> : undefined
                }
                rightIcon={
                  mode === 'record' ? (
                    targetHouseholds.length > 1 ? (
                      <ArrowRight className="w-4 h-4" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )
                  ) : undefined
                }
              >
                {mode === 'review'
                  ? 'Lưu thay đổi chỉ số'
                  : targetHouseholds.length > 1
                  ? 'Lưu & Ghi hộ tiếp theo'
                  : 'Lưu & Hoàn tất'}
              </Button>
            )}

            {targetHouseholds.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleNavigate(-1)}
                  leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                >
                  Hộ trước
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleNavigate(1)}
                  rightIcon={<SkipForward className="w-3.5 h-3.5" />}
                >
                  {mode === 'record' ? 'Bỏ qua hộ này' : 'Hộ tiếp theo'}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
