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
      <section className="py-2">
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 text-center shadow-xs">
          <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center mb-2">
            <Check className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">Không còn hộ nào cần nhắc</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tất cả 42 hộ đều đã ghi số nước và nộp tiền đủ.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Hộ cần chú ý ({pendingHouseholds.length})
        </h2>
        <span className="text-xs text-slate-400">Chạm để xem chi tiết</span>
      </div>

      <div className="space-y-2">
        {pendingHouseholds.map((household) => {
          const isWaterPending = !household.waterRecorded;
          const isPartial = household.status === 'partial';

          return (
            <div
              key={household.id}
              onClick={() => onSelectHousehold(household)}
              className="bg-white hover:bg-slate-50 border border-slate-200/80 p-3 rounded-xl shadow-xs transition-all flex items-center justify-between cursor-pointer group"
            >
              {/* Left: Room & Info */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 bg-slate-50 border border-slate-200/80 rounded-lg flex items-center justify-center font-semibold text-slate-800 text-xs font-display shrink-0">
                  {household.room}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {household.residentName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {isWaterPending ? (
                      <span className="text-sky-700 font-medium inline-flex items-center gap-1">
                        <Droplet className="w-3 h-3 fill-sky-600 text-sky-600" />
                        Chưa ghi nước
                      </span>
                    ) : isPartial ? (
                      <span className="text-slate-600 font-medium">
                        Còn thiếu {formatCurrency(household.remainingAmount)}
                      </span>
                    ) : (
                      <span className="text-slate-600 font-medium">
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
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors active:scale-95 cursor-pointer"
                  >
                    Ghi số
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(e) => onQuickRemind(household, e)}
                      className="w-8 h-8 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200/80 text-slate-600 hover:text-emerald-700 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                      title="Gửi tin Zalo"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => onQuickCollect(household, e)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors active:scale-95 flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Đã thu</span>
                    </button>
                  </>
                )}
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors ml-0.5" />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

