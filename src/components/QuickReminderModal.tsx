import React, { useState } from 'react';
import { Copy, Check, MessageSquare } from 'lucide-react';
import { Household } from '../types';
import { Modal, Button, formatVND } from './ui';

interface QuickReminderModalProps {
  household: Household | null;
  onClose: () => void;
}

export const QuickReminderModal: React.FC<QuickReminderModalProps> = ({
  household,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!household) return null;

  const defaultMessage = `Chào ${household.residentName} (Phòng ${household.room}), em gửi thông báo tiền chung tháng 08/2026 của tập thể mình: ${formatVND(household.remainingAmount)} (${household.note || 'Nước sinh hoạt + Vệ sinh + Đèn cầu thang'}). Nhờ ${household.residentName} gửi em qua số này hoặc đưa tiền mặt nhé ạ. Em cảm ơn!`;

  const handleCopy = () => {
    navigator.clipboard.writeText(defaultMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Modal
      isOpen={Boolean(household)}
      onClose={onClose}
      title="Mẫu tin nhắn nhắc phí"
      subtitle={`Gửi ${household.residentName} · Phòng ${household.room}`}
      icon={<MessageSquare className="w-4 h-4" />}
      maxWidth="md"
    >
      <div className="space-y-3.5">
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 text-xs text-slate-700 leading-relaxed">
          <p className="font-sans whitespace-pre-wrap select-all">
            {defaultMessage}
          </p>
        </div>

        <Button
          variant={copied ? 'primary' : 'secondary'}
          size="md"
          fullWidth
          onClick={handleCopy}
          leftIcon={
            copied ? (
              <Check className="w-4 h-4" />
            ) : (
              <Copy className="w-4 h-4" />
            )
          }
        >
          {copied ? 'Đã sao chép vào bộ nhớ tạm' : 'Sao chép tin nhắn Zalo'}
        </Button>
      </div>
    </Modal>
  );
};
