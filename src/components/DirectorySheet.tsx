import React, { useState, useEffect, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { Household, PeriodLedger } from '../types';
import { computeHouseholdBreakdown } from '../utils/ledger';
import { formatRelativeDate } from '../utils/format';
import {
  BottomSheet,
  SearchFilterSort,
  HouseholdRow,
  EmptyState,
  Button,
} from './ui';

interface DirectorySheetProps {
  isOpen: boolean;
  onClose: () => void;
  communityName: string;
  ledger: PeriodLedger;
  initialFilter?: string;
  onSelectHousehold: (household: Household) => void;
  onAddHousehold: () => void;
  onQuickCollect: (household: Household, e: React.MouseEvent) => void;
  onQuickRemind: (household: Household, e: React.MouseEvent) => void;
  onOpenWaterForHousehold: (householdId: string) => void;
}

export const DirectorySheet: React.FC<DirectorySheetProps> = ({
  isOpen,
  onClose,
  communityName,
  ledger,
  initialFilter = 'all',
  onSelectHousehold,
  onAddHousehold,
  onQuickCollect,
  onQuickRemind,
  onOpenWaterForHousehold,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterId, setFilterId] = useState(initialFilter);
  const [sortId, setSortId] = useState('room_asc');

  const isClosed = ledger.status === 'closed';

  useEffect(() => {
    if (isOpen) {
      setFilterId(initialFilter || 'all');
    }
  }, [isOpen, initialFilter]);

  const enriched = useMemo(
    () =>
      ledger.households.map((h) => ({
        household: h,
        breakdown: computeHouseholdBreakdown(h, ledger.feeConfig),
      })),
    [ledger.households, ledger.feeConfig]
  );

  if (!isOpen) return null;

  const filtered = enriched
    .filter(({ household: h, breakdown: b }) => {
      const q = searchTerm.trim().toLowerCase();
      const matchSearch =
        !q ||
        h.room.toLowerCase().includes(q) ||
        h.residentName.toLowerCase().includes(q) ||
        (h.phone && h.phone.toLowerCase().includes(q));

      if (!matchSearch) return false;

      if (filterId === 'unpaid')
        return b.status === 'unpaid' || b.status === 'partial';
      if (filterId === 'pending_water') return b.status === 'pending_water';
      if (filterId === 'paid') return b.status === 'paid';
      if (filterId === 'exempt') return b.status === 'exempt';
      return true;
    })
    .sort((a, b) => {
      if (sortId === 'debt_desc') {
        return b.breakdown.remainingAmount - a.breakdown.remainingAmount;
      }
      if (sortId === 'water_desc') {
        return b.breakdown.waterUsage - a.breakdown.waterUsage;
      }
      return a.household.room.localeCompare(b.household.room, undefined, {
        numeric: true,
      });
    });

  const activeCount = enriched.filter((e) => e.household.active).length;
  const unpaidCount = enriched.filter(
    (e) => e.breakdown.status === 'unpaid' || e.breakdown.status === 'partial'
  ).length;
  const waterPendingCount = enriched.filter(
    (e) => e.breakdown.status === 'pending_water'
  ).length;
  const paidCount = enriched.filter(
    (e) => e.breakdown.status === 'paid'
  ).length;
  const exemptCount = enriched.filter(
    (e) => e.breakdown.status === 'exempt'
  ).length;

  const filters = [
    { id: 'all', label: 'Tất cả', count: enriched.length },
    { id: 'unpaid', label: 'Chưa nộp', count: unpaidCount },
    { id: 'pending_water', label: 'Chưa ghi nước', count: waterPendingCount },
    { id: 'paid', label: 'Đã xong', count: paidCount },
    ...(exemptCount > 0
      ? [{ id: 'exempt', label: 'Phòng trống', count: exemptCount }]
      : []),
  ];

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Danh bạ ${activeCount} hộ đang ở`}
      subtitle={`${communityName} · ${ledger.label}`}
      maxHeight="max-h-[92vh]"
    >
      <div className="space-y-3.5">
        {!isClosed && (
          <div className="flex items-center justify-end">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                onClose();
                onAddHousehold();
              }}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Thêm hộ mới
            </Button>
          </div>
        )}

        <SearchFilterSort
          searchQuery={searchTerm}
          onSearchChange={setSearchTerm}
          searchPlaceholder="Tìm theo số phòng, tên chủ hộ, SĐT..."
          filters={filters}
          activeFilterId={filterId}
          onFilterChange={setFilterId}
          sortOptions={[
            { id: 'room_asc', label: 'Xếp: Phòng A-Z' },
            { id: 'debt_desc', label: 'Xếp: Nợ nhiều nhất' },
            { id: 'water_desc', label: 'Xếp: Dùng nước cao' },
          ]}
          activeSortId={sortId}
          onSortChange={setSortId}
          totalResults={enriched.length}
          filteredCount={filtered.length}
          onClearAll={() => {
            setSearchTerm('');
            setFilterId('all');
          }}
        />

        {filtered.length === 0 ? (
          <EmptyState
            preset="no_search_results"
            description={
              searchTerm
                ? `Không có hộ dân nào khớp với từ khóa "${searchTerm}".`
                : 'Không có hộ dân nào trong mục lọc đang chọn.'
            }
            action={{
              label: 'Xóa bộ lọc tìm kiếm',
              onClick: () => {
                setSearchTerm('');
                setFilterId('all');
              },
            }}
          />
        ) : (
          <div className="space-y-1.5 overflow-y-auto max-h-[55vh] pr-0.5">
            {filtered.map(({ household, breakdown }) => {
              const cleanPhone = household.phone?.replace(/[\s.\-()]/g, '');
              const isWaterPending = breakdown.status === 'pending_water';
              const isNeedPay =
                breakdown.status === 'unpaid' || breakdown.status === 'partial';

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
                  onClick={() => {
                    onSelectHousehold(household);
                    onClose();
                  }}
                  onCall={
                    cleanPhone
                      ? (e) => {
                          e.stopPropagation();
                          window.location.href = `tel:${cleanPhone}`;
                        }
                      : undefined
                  }
                  onZalo={
                    !isClosed && household.active
                      ? (e) => {
                          e.stopPropagation();
                          onQuickRemind(household, e);
                        }
                      : undefined
                  }
                  primaryActionLabel={
                    isClosed || !household.active
                      ? undefined
                      : isWaterPending
                      ? 'Ghi số'
                      : isNeedPay
                      ? 'Đã thu'
                      : undefined
                  }
                  onPrimaryAction={
                    isClosed || !household.active
                      ? undefined
                      : (e) => {
                          e.stopPropagation();
                          if (isWaterPending) {
                            onClose();
                            onOpenWaterForHousehold(household.id);
                          } else if (isNeedPay) {
                            onQuickCollect(household, e);
                          }
                        }
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
