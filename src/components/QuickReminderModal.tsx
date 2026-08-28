import React, { useState } from 'react';
import { X, Copy, Check, MessageSquare } from 'lucide-react';
import { Household } from '../types';
import { formatCurrency } from '../data/mockData';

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

  const defaultMessage = `Chào ${household.residentName} (Phòng ${household.room}), em gửi thông báo tiền chung tháng 08/2026 của tập thể mình: ${formatCurrency(household.remainingAmount)} (${household.note || 'Nước sinh hoạt + Vệ sinh + Đèn cầu thang'}). Nhờ ${household.residentName} gửi em qua số này hoặc đưa tiền mặt nhé ạ. Em cảm ơn!`;

  const handleCopy = () => {
    navigator.clipboard.writeText(defaultMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xl relative">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-slate-900 leading-tight">
                Mẫu tin nhắn
              </h3>
              <p className="text-xs text-slate-500">
                Gửi {household.residentName} · Phòng {household.room}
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

        <div className="mt-3.5 space-y-3">
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 text-xs text-slate-700 leading-relaxed">
            <p className="font-sans whitespace-pre-wrap">{defaultMessage}</p>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className={`w-full py-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors active:scale-98 cursor-pointer ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép gửi Zalo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

