import React from 'react';
import { FeeConfig, Household } from '../types';
import { computeHouseholdBreakdown } from '../utils/ledger';
import { formatRelativeDate } from '../utils/format';
import { HouseholdRow, EmptyState } from './ui';

interface AttentionHouseholdsProps {
  households: Household[];
  totalActiveHouseholds: number;
  feeConfig: FeeConfig;
  isClosed?: boolean;
  onSelectHousehold: (household: Household) => void;
  onQuickCollect: (household: Household, e: React.MouseEvent) => void;
  onQuickRemind: (household: Household, e: React.MouseEvent) => void;
  onOpenWaterForHousehold: (householdId: string) => void;
}

export const AttentionHouseholds: React.FC<AttentionHouseholdsProps> = ({
  households,
  totalActiveHouseholds,
  feeConfig,
  isClosed = false,
  onSelectHousehold,
  onQuickCollect,
  onQuickRemind,
  onOpenWaterForHousehold,
}) => {
  const pendingItems = households
    .map((h) => ({
      household: h,
      breakdown: computeHouseholdBreakdown(h, feeConfig),
    }))
    .filter(
      ({ household, breakdown }) =>
        household.active &&
        (breakdown.status === 'unpaid' ||
          breakdown.status === 'partial' ||
          breakdown.status === 'pending_water')
    );

  if (pendingItems.length === 0) {
    return (
      <section className="py-1">
        <EmptyState
          preset="no_attention"
          description={`Tất cả ${totalActiveHouseholds} hộ đang sinh hoạt đều đã ghi số nước và nộp tiền đầy đủ.`}
        />
      </section>
    );
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Hộ cần chú ý ({pendingItems.length})
        </h2>
        <span className="text-[11px] text-slate-400">Chạm để xem chi tiết</span>
      </div>

      <div className="space-y-2">
        {pendingItems.map(({ household, breakdown }) => {
          const isWaterPending = breakdown.status === 'pending_water';
          const cleanPhone = household.phone?.replace(/[\s.\-()]/g, '');

          return (
            <HouseholdRow
              key={household.id}
              room={household.room}
              residentName={household.residentName}
              phone={household.phone}
              status={breakdown.status}
              remainingAmount={breakdown.remainingAmount}
              waterUsage={breakdown.waterUsage}
              waterRecorded={household.waterRecorded}
              note={household.note}
              reminderLabel={
                household.lastReminderDate
                  ? `Đã nhắc ${formatRelativeDate(household.lastReminderDate)}`
                  : undefined
              }
              onClick={() => onSelectHousehold(household)}
              onCall={
                cleanPhone
                  ? (e) => {
                      e.stopPropagation();
                      window.location.href = `tel:${cleanPhone}`;
                    }
                  : undefined
              }
              onZalo={
                isClosed
                  ? undefined
                  : (e) => {
                      e.stopPropagation();
                      onQuickRemind(household, e);
                    }
              }
              primaryActionLabel={
                isClosed ? undefined : isWaterPending ? 'Ghi số' : 'Đã thu'
              }
              onPrimaryAction={
                isClosed
                  ? undefined
                  : (e) => {
                      e.stopPropagation();
                      if (isWaterPending) {
                        onOpenWaterForHousehold(household.id);
                      } else {
                        onQuickCollect(household, e);
                      }
                    }
              }
            />
          );
        })}
      </div>
    </section>
  );
};
