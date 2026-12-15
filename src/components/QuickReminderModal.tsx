import React, { useState, useEffect } from 'react';
import { Copy, Check, MessageSquare, QrCode } from 'lucide-react';
import { Household, PeriodLedger, VillageHeadProfile } from '../types';
import {
  computeHouseholdBreakdown,
  generateHouseholdReminderText,
} from '../utils/ledger';
import { buildVietQRUrl } from '../utils/vietqr';
import { copyToClipboard } from '../utils/storage';
import { formatVND } from '../utils/format';
import { Modal, Button, Textarea } from './ui';

interface QuickReminderModalProps {
  household: Household | null;
  ledger: PeriodLedger;
  communityName: string;
  profile: VillageHeadProfile;
  onClose: () => void;
  onReminderCopied: (householdId: string) => void;
}

export const QuickReminderModal: React.FC<QuickReminderModalProps> = ({
  household,
  ledger,
  communityName,
  profile,
  onClose,
  onReminderCopied,
}) => {
  const [copied, setCopied] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    if (!household) return;
    setCopied(false);
    setQrError(false);
    setMessageText(
      generateHouseholdReminderText(household, ledger, communityName, profile)
    );
  }, [household, ledger, communityName, profile]);

  if (!household) return null;

  const breakdown = computeHouseholdBreakdown(household, ledger.feeConfig);
  const canShowQr =
    Boolean(profile.bank?.accountNumber && profile.bank?.bankBin) &&
    household.waterRecorded &&
    breakdown.remainingAmount > 0;
  const qrUrl =
    canShowQr && profile.bank
      ? buildVietQRUrl(
          profile.bank,
          breakdown.remainingAmount,
          `P${household.room} ${ledger.id}`
        )
      : '';

  const handleCopy = async () => {
    const ok = await copyToClipboard(messageText);
    if (ok) {
      setCopied(true);
      onReminderCopied(household.id);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <Modal
      isOpen={Boolean(household)}
      onClose={onClose}
      title="Nhắc phí & Gửi Zalo"
      subtitle={`Gửi ${household.residentName} · Phòng ${household.room} (${ledger.label})`}
      icon={<MessageSquare className="w-4 h-4" />}
      maxWidth="md"
    >
      <div className="space-y-3.5">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
            Nội dung tin nhắn (có thể chỉnh sửa trước khi sao chép)
          </label>
          <Textarea
            rows={7}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="text-xs leading-relaxed bg-slate-50"
          />
        </div>

        {/* VietQR Preview if bank is configured */}
        {canShowQr && profile.bank && (
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex items-center gap-3">
            {!qrError ? (
              <img
                src={qrUrl}
                alt={`Mã VietQR thu ${formatVND(breakdown.remainingAmount)}`}
                onError={() => setQrError(true)}
                className="w-24 h-24 rounded-lg border border-slate-200 bg-white object-contain shrink-0"
              />
            ) : (
              <div className="w-24 h-24 rounded-lg border border-slate-200 bg-white flex flex-col items-center justify-center text-slate-400 shrink-0 text-[10px] text-center p-1">
                <QrCode className="w-6 h-6 mb-1" />
                <span>Không tải được QR</span>
              </div>
            )}
            <div className="min-w-0 text-[11px] space-y-0.5">
              <div className="font-bold text-slate-900">
                VietQR chuyển khoản nhanh
              </div>
              <div className="text-slate-600">
                {profile.bank.bankShortName} ·{' '}
                <strong className="text-slate-900 tabular-nums">
                  {profile.bank.accountNumber}
                </strong>
              </div>
              <div className="text-slate-600 truncate">
                Chủ TK: {profile.bank.accountName}
              </div>
              <div className="text-emerald-700 font-bold tabular-nums">
                Số tiền: {formatVND(breakdown.remainingAmount)}
              </div>
              <div className="text-slate-500">
                Nội dung: P{household.room} {ledger.id}
              </div>
            </div>
          </div>
        )}

        <Button
          variant={copied ? 'primary' : 'secondary'}
          size="md"
          fullWidth
          onClick={handleCopy}
          leftIcon={
            copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />
          }
        >
          {copied ? 'Đã sao chép tin nhắn & ghi nhận đã nhắc' : 'Sao chép tin nhắn Zalo'}
        </Button>
      </div>
    </Modal>
  );
};
