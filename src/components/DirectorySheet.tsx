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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xl relative max-h-[90vh] flex flex-col">
        {/* Mobile Drag Handle */}
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-base text-slate-900">
              Danh bạ 42 hộ sinh hoạt
            </h3>
            <p className="text-xs text-slate-500">
              Tập thể Thanh Niên Xung Kích
            </p>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="mt-3 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo số phòng hoặc tên..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/20 rounded-lg text-xs font-normal text-slate-900 outline-none placeholder:text-slate-400 transition-all"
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
                className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-lg flex items-center justify-between cursor-pointer transition-colors shadow-2xs group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-md bg-white border border-slate-200/80 text-slate-700 font-semibold text-xs flex items-center justify-center font-display">
                    {household.room}
                  </div>
                  <div>
                    <div className="font-medium text-sm text-slate-900 group-hover:text-emerald-800 transition-colors">
                      {household.residentName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {household.phone || 'Chưa lưu SĐT'}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 text-xs">
                  {isPaid ? (
                    <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Đã nộp
                    </span>
                  ) : !household.waterRecorded ? (
                    <span className="text-sky-700 font-medium inline-flex items-center gap-1">
                      <Droplet className="w-3 h-3 fill-sky-600 text-sky-600" /> Chưa ghi nước
                    </span>
                  ) : (
                    <span className="text-slate-700 font-medium font-display tabular-nums">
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

