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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-[390px] rounded-t-3xl sm:rounded-3xl border border-slate-100 p-5 shadow-2xl relative">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-[15px] text-slate-900">
                Tin Nhắn Nhắc Việc
              </h3>
              <p className="text-[11px] text-slate-400">
                Gửi cho {household.residentName} · P.{household.room}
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

        <div className="mt-4 space-y-3">
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-xs text-slate-700 leading-relaxed relative">
            <p className="font-sans whitespace-pre-wrap">{defaultMessage}</p>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className={`w-full py-3.5 rounded-xl font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-white" />
                <span>Đã sao chép tin nhắn!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Sao chép gửi qua Zalo / SMS</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

