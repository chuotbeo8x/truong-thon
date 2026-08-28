import React from 'react';
import { Household } from '../types';
import { HouseholdRow, EmptyState } from './ui';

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
      <section className="py-1">
        <EmptyState
          preset="no_attention"
          description="Tất cả 42 hộ đều đã ghi số nước và nộp tiền đầy đủ."
        />
      </section>
    );
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Hộ cần chú ý ({pendingHouseholds.length})
        </h2>
        <span className="text-[11px] text-slate-400">Chạm để xem chi tiết</span>
      </div>

      <div className="space-y-2">
        {pendingHouseholds.map((household) => {
          const isWaterPending = !household.waterRecorded;
          const status = isWaterPending ? 'pending_water' : household.status;

          return (
            <HouseholdRow
              key={household.id}
              room={household.room}
              residentName={household.residentName}
              phone={household.phone}
              status={status}
              remainingAmount={household.remainingAmount}
              waterUsage={household.waterUsage}
              waterRecorded={household.waterRecorded}
              note={household.note}
              onClick={() => onSelectHousehold(household)}
              onCall={(e) => onQuickRemind(household, e)}
              primaryActionLabel={isWaterPending ? 'Ghi số' : 'Đã thu'}
              onPrimaryAction={(e) => {
                if (isWaterPending) {
                  onOpenWaterModal();
                } else {
                  onQuickCollect(household, e);
                }
              }}
            />
          );
        })}
      </div>
    </section>
  );
};
