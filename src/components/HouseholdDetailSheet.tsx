import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Check,
  CheckCheck,
  Phone,
  Droplet,
  Edit3,
  Plus,
  Trash2,
  Banknote,
  Landmark,
} from 'lucide-react';
import { Household, PaymentMethod, PeriodLedger } from '../types';
import { computeHouseholdBreakdown } from '../utils/ledger';
import { formatRelativeDate, formatVND } from '../utils/format';
import {
  BottomSheet,
  StatusBadge,
  Button,
  CurrencyInput,
  FormField,
  Input,
  Alert,
  SegmentedControl,
} from './ui';

interface HouseholdDetailSheetProps {
  household: Household | null;
  ledger: PeriodLedger;
  onClose: () => void;
  onAddPayment: (
    householdId: string,
    amount: number,
    method: PaymentMethod,
    note?: string
  ) => void;
  onDeletePayment: (householdId: string, paymentId: string) => void;
  onAddExtraFee: (householdId: string, label: string, amount: number) => void;
  onDeleteExtraFee: (householdId: string, extraFeeId: string) => void;
  onOpenRemind: (household: Household) => void;
  onOpenWaterForHousehold: (householdId: string) => void;
  onEditHousehold: (household: Household) => void;
}

export const HouseholdDetailSheet: React.FC<HouseholdDetailSheetProps> = ({
  household,
  ledger,
  onClose,
  onAddPayment,
  onDeletePayment,
  onAddExtraFee,
  onDeleteExtraFee,
  onOpenRemind,
  onOpenWaterForHousehold,
  onEditHousehold,
}) => {
  const isClosed = ledger.status === 'closed';
  const breakdown = household
    ? computeHouseholdBreakdown(household, ledger.feeConfig)
    : null;

  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNote, setPayNote] = useState<string>('');
  const [payError, setPayError] = useState<string>('');

  const [showExtraForm, setShowExtraForm] = useState(false);
  const [extraLabel, setExtraLabel] = useState('');
  const [extraAmount, setExtraAmount] = useState<number>(0);
  const [extraType, setExtraType] = useState<'add' | 'deduct'>('add');
  const [extraError, setExtraError] = useState('');

  useEffect(() => {
    if (!household || !breakdown) return;
    setPayAmount(breakdown.remainingAmount);
    setPayNote('');
    setPayError('');
  }, [household?.id, breakdown?.remainingAmount]);

  useEffect(() => {
    setShowExtraForm(false);
    setExtraLabel('');
    setExtraAmount(0);
    setExtraType('add');
    setExtraError('');
  }, [household?.id]);

  if (!household || !breakdown) return null;

  const isPaid = breakdown.status === 'paid';
  const cleanPhone = household.phone?.replace(/[\s.\-()]/g, '');

  const handleConfirmPayment = () => {
    if (isClosed || !household.active || !household.waterRecorded) return;
    if (payAmount <= 0) {
      setPayError('Số tiền thu phải lớn hơn 0 đ');
      return;
    }
    if (payAmount > breakdown.remainingAmount) {
      setPayError(
        `Không thể thu vượt quá số còn thiếu (${formatVND(breakdown.remainingAmount)})`
      );
      return;
    }

    const isFull = payAmount >= breakdown.remainingAmount;
    onAddPayment(household.id, payAmount, payMethod, payNote.trim() || undefined);
    setPayError('');
    setPayNote('');
    if (isFull) {
      onClose();
    }
  };

  const handleAddExtraSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraLabel.trim()) {
      setExtraError('Vui lòng nhập tên khoản phụ thu / giảm trừ');
      return;
    }
    if (extraAmount <= 0) {
      setExtraError('Số tiền phải lớn hơn 0 đ');
      return;
    }
    const signedAmount = extraType === 'deduct' ? -extraAmount : extraAmount;
    onAddExtraFee(household.id, extraLabel.trim(), signedAmount);
    setShowExtraForm(false);
    setExtraLabel('');
    setExtraAmount(0);
    setExtraError('');
  };

  return (
    <BottomSheet
      isOpen={Boolean(household)}
      onClose={onClose}
      title={`Phòng ${household.room} · ${household.residentName}`}
      subtitle={`Chi tiết sổ thu ${ledger.label}`}
      maxHeight="max-h-[90vh]"
    >
      <div className="space-y-4">
        {/* Status & Quick Actions Strip */}
        <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[11px] text-slate-500 font-medium">
                  Trạng thái:
                </span>
                <StatusBadge status={breakdown.status} size="sm" />
                {household.lastReminderDate && (
                  <span className="text-[10px] text-emerald-700 font-medium">
                    · Đã nhắc {formatRelativeDate(household.lastReminderDate)}
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                {cleanPhone ? (
                  <a
                    href={`tel:${cleanPhone}`}
                    className="hover:text-emerald-700 underline decoration-slate-300"
                  >
                    {household.phone}
                  </a>
                ) : (
                  <span className="text-slate-500 font-normal">Chưa lưu SĐT</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {!isClosed && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onClose();
                    onEditHousehold(household);
                  }}
                  leftIcon={<Edit3 className="w-3.5 h-3.5 text-slate-500" />}
                >
                  Sửa hộ
                </Button>
              )}
              {household.active && !isClosed && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onOpenRemind(household)}
                  leftIcon={<MessageSquare className="w-3.5 h-3.5 text-emerald-600" />}
                >
                  Gửi Zalo
                </Button>
              )}
            </div>
          </div>

          {household.note && (
            <p className="text-[11px] text-slate-600 bg-white border border-slate-200/70 rounded-lg px-2.5 py-1.5">
              Ghi chú: {household.note}
            </p>
          )}
        </div>

        {/* Inactive room state */}
        {!household.active ? (
          <Alert variant="info" title="Phòng đang để trống / tạm ngừng thu">
            Phòng này không tính vào tổng số hộ cần thu trong {ledger.label}. Bạn có
            thể bấm &ldquo;Sửa hộ&rdquo; để kích hoạt lại khi có cư dân chuyển vào.
          </Alert>
        ) : (
          <>
            {/* Money Breakdown Details (100% consistent with computeHouseholdBreakdown) */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wide">
                <span>Chi tiết các khoản thu</span>
                {!isClosed && (
                  <button
                    type="button"
                    onClick={() => onOpenWaterForHousehold(household.id)}
                    className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 normal-case underline cursor-pointer"
                  >
                    {household.waterRecorded ? 'Sửa số nước' : 'Ghi số nước'}
                  </button>
                )}
              </div>

              <div className="space-y-2.5 text-xs divide-y divide-slate-200/60">
                {/* Water Fee */}
                <div className="pt-2 first:pt-0 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-900 font-semibold block">
                      Tiền nước sinh hoạt
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {household.waterRecorded
                        ? `${household.waterPrevious} → ${
                            household.waterCurrent ?? household.waterPrevious
                          } (${breakdown.waterUsage} m³ × ${formatVND(
                            ledger.feeConfig.waterPricePerM3
                          )})`
                        : `Kỳ trước: ${household.waterPrevious} m³ · Chưa chốt số mới`}
                    </span>
                  </div>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm font-display tabular-nums">
                    {household.waterRecorded ? formatVND(breakdown.waterFee) : '—'}
                  </span>
                </div>

                {/* Sanitation & Trash */}
                <div className="pt-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-900 font-semibold block">
                      Phí rác & vệ sinh xóm
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {household.exemptFixedFees
                        ? 'Miễn phí định mức chuẩn'
                        : 'Định mức hàng tháng'}
                    </span>
                  </div>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm font-display tabular-nums">
                    {formatVND(breakdown.trashFee)}
                  </span>
                </div>

                {/* Common electricity */}
                <div className="pt-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-900 font-semibold block">
                      Đèn sân & cầu thang
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {household.exemptFixedFees
                        ? 'Miễn phí định mức chuẩn'
                        : 'Bổ đầu hộ'}
                    </span>
                  </div>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm font-display tabular-nums">
                    {formatVND(breakdown.lightFee)}
                  </span>
                </div>

                {/* Extra Fees / Deductions */}
                {(household.extraFees ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="pt-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-slate-900 font-semibold block truncate">
                        {item.label}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {item.amount >= 0 ? 'Phụ thu riêng' : 'Giảm trừ riêng'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-bold text-xs sm:text-sm font-display tabular-nums ${
                          item.amount < 0 ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {item.amount < 0 ? '-' : ''}
                        {formatVND(Math.abs(item.amount))}
                      </span>
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => onDeleteExtraFee(household.id, item.id)}
                          aria-label={`Xóa khoản ${item.label}`}
                          className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {/* Add Extra Fee Toggle & Inline Form */}
                {!isClosed && (
                  <div className="pt-2">
                    {!showExtraForm ? (
                      <button
                        type="button"
                        onClick={() => setShowExtraForm(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm phụ thu / giảm trừ</span>
                      </button>
                    ) : (
                      <form
                        onSubmit={handleAddExtraSubmit}
                        className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-800 text-xs">
                            Khoản điều chỉnh riêng
                          </span>
                          <SegmentedControl
                            size="sm"
                            className="w-auto"
                            value={extraType}
                            onChange={setExtraType}
                            options={[
                              { value: 'add', label: 'Phụ thu (+)' },
                              { value: 'deduct', label: 'Giảm trừ (-)' },
                            ]}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Input
                            placeholder="VD: Sửa khóa, giảm phí..."
                            value={extraLabel}
                            onChange={(e) => setExtraLabel(e.target.value)}
                          />
                          <CurrencyInput
                            value={extraAmount}
                            onChangeValue={setExtraAmount}
                            placeholder="Số tiền"
                          />
                        </div>
                        {extraError && (
                          <p className="text-[11px] text-rose-600 font-medium">
                            {extraError}
                          </p>
                        )}
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setShowExtraForm(false)}
                          >
                            Hủy
                          </Button>
                          <Button size="sm" variant="primary" type="submit">
                            Lưu khoản
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Paid Summary & Payment History */}
                {household.payments.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-emerald-800 font-semibold">
                      <span>Lịch sử đã nộp ({household.payments.length} lần)</span>
                      <span className="font-bold font-display tabular-nums">
                        -{formatVND(breakdown.amountPaid)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {household.payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 bg-white border border-slate-200/70 rounded-lg px-2.5 py-1.5 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800">
                              {p.method === 'transfer' ? 'Chuyển khoản' : 'Tiền mặt'}
                            </span>
                            <span className="text-slate-400">
                              {' '}
                              · {formatRelativeDate(p.paidAt)}
                            </span>
                            {p.note && (
                              <span className="text-slate-500 italic block truncate">
                                {p.note}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-bold text-emerald-700 tabular-nums">
                              {formatVND(p.amount)}
                            </span>
                            {!isClosed && (
                              <button
                                type="button"
                                onClick={() => onDeletePayment(household.id, p.id)}
                                title="Xóa lần thu này"
                                aria-label="Xóa lần thu này"
                                className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Total Row */}
              <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  {household.waterRecorded ? 'Cần thu còn lại' : 'Tổng phải thu'}
                </span>
                <span className="font-bold text-lg sm:text-xl text-slate-900 font-display tabular-nums">
                  {household.waterRecorded
                    ? formatVND(breakdown.remainingAmount)
                    : 'Chờ ghi số nước'}
                </span>
              </div>
            </div>

            {/* Action Section */}
            {!household.waterRecorded ? (
              <div className="space-y-2.5">
                <Alert variant="info">
                  Cần ghi chỉ số nước sạch trước khi xác nhận thu tiền cho phòng{' '}
                  {household.room}.
                </Alert>
                {!isClosed && (
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={() => onOpenWaterForHousehold(household.id)}
                    leftIcon={<Droplet className="w-4 h-4 fill-white" />}
                  >
                    Ghi số nước cho phòng {household.room}
                  </Button>
                )}
              </div>
            ) : isPaid ? (
              <div className="py-2.5 px-3 text-center text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-center gap-1.5">
                <CheckCheck className="w-4 h-4 text-emerald-600" />
                <span>Hộ này đã hoàn thành tiền {ledger.label}</span>
              </div>
            ) : isClosed ? (
              <Alert variant="warning">
                Kỳ {ledger.label} đã chốt sổ, không thể ghi nhận thêm giao dịch thu.
              </Alert>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    Ghi nhận thu tiền
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPayAmount(breakdown.remainingAmount);
                        setPayError('');
                      }}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                        payAmount === breakdown.remainingAmount
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      Thu đủ
                    </button>
                    {breakdown.remainingAmount >= 20000 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayAmount(
                            Math.round(breakdown.remainingAmount / 2000) * 1000
                          );
                          setPayError('');
                        }}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium border bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Tạm ứng 50%
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <FormField label="Số tiền nhận" error={payError}>
                    <CurrencyInput
                      value={payAmount}
                      onChangeValue={(val) => {
                        setPayAmount(val);
                        setPayError('');
                      }}
                      error={Boolean(payError)}
                    />
                  </FormField>

                  <FormField label="Hình thức">
                    <SegmentedControl
                      size="sm"
                      value={payMethod}
                      onChange={setPayMethod}
                      options={[
                        {
                          value: 'cash',
                          label: 'Tiền mặt',
                          icon: <Banknote className="w-3.5 h-3.5" />,
                        },
                        {
                          value: 'transfer',
                          label: 'Chuyển khoản',
                          icon: <Landmark className="w-3.5 h-3.5" />,
                        },
                      ]}
                    />
                  </FormField>
                </div>

                <Input
                  placeholder="Ghi chú giao dịch (VD: Hẹn cuối tháng đóng nốt)..."
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                />

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={handleConfirmPayment}
                  leftIcon={<Check className="w-4 h-4 text-emerald-200" />}
                >
                  {payAmount < breakdown.remainingAmount && payAmount > 0
                    ? `Ghi nhận nộp trước ${formatVND(payAmount)}`
                    : `Xác nhận đã thu ${formatVND(payAmount)}`}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </BottomSheet>
  );
};
