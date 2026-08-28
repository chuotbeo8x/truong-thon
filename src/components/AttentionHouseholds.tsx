import React from 'react';
import { Household } from '../types';
import { formatCurrency } from '../data/mockData';
import { Check, ChevronRight, MessageSquare, Droplet } from 'lucide-react';

interface AttentionHouseholdsProps {
  households: Household[];
  onSelectHousehold: (household: Household) => void;
  onQuickCollect: (household: Household, e: React.MouseEvent) => void;
  onQuickRemind: (household: Household, e: React.MouseEvent) => void;
  onOpenWaterModal: () => void;
}

export const AttentionHouseholds: React.FC<AttentionHouseholdsProps> = ({
  households,
  onSelectHousehold,
  onQuickCollect,
  onQuickRemind,
  onOpenWaterModal,
}) => {
  const pendingHouseholds = households.filter(
    (h) => h.status === 'unpaid' || h.status === 'partial' || !h.waterRecorded
  );

  if (pendingHouseholds.length === 0) {
    return (
      <section className="px-6 py-2">
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 text-center">
          <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center mb-2">
            <Check className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">Không còn hộ nào cần nhắc</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tất cả 42 hộ đều đã ghi số nước và nộp tiền đủ.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="px-6">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          Hộ Cần Chú Ý ({pendingHouseholds.length})
        </h3>
        <span className="text-[11px] text-slate-400">Chạm để xem chi tiết</span>
      </div>

      <div className="space-y-2">
        {pendingHouseholds.map((household) => {
          const isWaterPending = !household.waterRecorded;
          const isPartial = household.status === 'partial';

          return (
            <div
              key={household.id}
              onClick={() => onSelectHousehold(household)}
              className="bg-white hover:bg-slate-50/90 active:bg-slate-100 p-3 rounded-2xl border border-slate-100 shadow-2xs transition-all flex items-center justify-between cursor-pointer group"
            >
              {/* Left: Room Badge & Info */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center font-bold text-slate-700 text-sm font-display shrink-0">
                  {household.room}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {household.residentName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {isWaterPending ? (
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md font-bold uppercase inline-flex items-center gap-0.5">
                        <Droplet className="w-2.5 h-2.5 fill-emerald-600" />
                        Chưa ghi nước
                      </span>
                    ) : isPartial ? (
                      <span className="text-[10px] text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md font-bold uppercase">
                        Còn thiếu {formatCurrency(household.remainingAmount)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md font-bold uppercase">
                        Chưa đóng {formatCurrency(household.remainingAmount)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Actions */}
              <div className="flex items-center gap-1.5 shrink-0">
                {isWaterPending ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenWaterModal();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors active:scale-95"
                  >
                    Ghi số
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(e) => onQuickRemind(household, e)}
                      className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors active:scale-95"
                      title="Gửi tin nhắn Zalo"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => onQuickCollect(household, e)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors active:scale-95 flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Đã thu</span>
                    </button>
                  </>
                )}
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 transition-colors" />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

