import React, { useState } from 'react';
import { X, Search, CheckCircle2, Droplet } from 'lucide-react';
import { Household } from '../types';
import { formatCurrency } from '../data/mockData';

interface DirectorySheetProps {
  isOpen: boolean;
  onClose: () => void;
  households: Household[];
  onSelectHousehold: (household: Household) => void;
}

export const DirectorySheet: React.FC<DirectorySheetProps> = ({
  isOpen,
  onClose,
  households,
  onSelectHousehold,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  if (!isOpen) return null;

  const filtered = households.filter(
    (h) =>
      h.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
      h.residentName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-[390px] rounded-t-3xl sm:rounded-3xl border border-slate-100 p-5 shadow-2xl relative max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Danh bạ 42 hộ sinh hoạt
            </h3>
            <p className="text-xs text-slate-400">
              Tập thể Thanh Niên Xung Kích
            </p>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="mt-3 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo số phòng (203...) hoặc tên..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 focus:border-emerald-600 rounded-xl text-xs text-slate-800 outline-none placeholder:text-slate-400 transition-colors"
          />
        </div>

        {/* List */}
        <div className="mt-3 space-y-1.5 overflow-y-auto flex-1 pr-1">
          {filtered.map((household) => {
            const isPaid = household.status === 'paid';
            return (
              <div
                key={household.id}
                onClick={() => {
                  onSelectHousehold(household);
                  onClose();
                }}
                className="p-3 bg-white hover:bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between cursor-pointer transition-colors shadow-2xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-800 font-bold text-xs flex items-center justify-center font-display">
                    {household.room}
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-slate-900">
                      {household.residentName}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {household.phone || 'Chưa có SĐT'}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  {isPaid ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md uppercase">
                      <CheckCircle2 className="w-3 h-3" /> Đã nộp
                    </span>
                  ) : !household.waterRecorded ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md uppercase">
                      <Droplet className="w-3 h-3" /> Chưa ghi nước
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md uppercase">
                      Còn {formatCurrency(household.remainingAmount)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

