import React, { useState } from 'react';
import { Household } from '../types';
import {
  BottomSheet,
  SearchFilterSort,
  HouseholdRow,
  EmptyState,
} from './ui';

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
  const [filterId, setFilterId] = useState('all');
  const [sortId, setSortId] = useState('room_asc');

  if (!isOpen) return null;

  // Filter and sort logic
  const filtered = households
    .filter((h) => {
      const matchSearch =
        h.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
        h.residentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (h.phone && h.phone.includes(searchTerm));

      if (!matchSearch) return false;

      if (filterId === 'unpaid') return h.status === 'unpaid' || h.status === 'partial';
      if (filterId === 'pending_water') return !h.waterRecorded;
      if (filterId === 'paid') return h.status === 'paid';
      return true;
    })
    .sort((a, b) => {
      if (sortId === 'debt_desc') return b.remainingAmount - a.remainingAmount;
      if (sortId === 'water_desc') return (b.waterUsage || 0) - (a.waterUsage || 0);
      return a.room.localeCompare(b.room, undefined, { numeric: true });
    });

  const unpaidCount = households.filter(
    (h) => h.status === 'unpaid' || h.status === 'partial'
  ).length;
  const waterPendingCount = households.filter((h) => !h.waterRecorded).length;
  const paidCount = households.filter((h) => h.status === 'paid').length;

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Danh bạ ${households.length} hộ sinh hoạt`}
      subtitle="Tập thể Thanh Niên Xung Kích"
      maxHeight="max-h-[92vh]"
    >
      <div className="space-y-3.5">
        {/* Unified Search, Filter & Sort Component */}
        <SearchFilterSort
          searchQuery={searchTerm}
          onSearchChange={setSearchTerm}
          searchPlaceholder="Tìm theo số phòng, tên chủ hộ, SĐT..."
          filters={[
            { id: 'all', label: 'Tất cả', count: households.length },
            { id: 'unpaid', label: 'Chưa nộp', count: unpaidCount },
            { id: 'pending_water', label: 'Chưa ghi nước', count: waterPendingCount },
            { id: 'paid', label: 'Đã xong', count: paidCount },
          ]}
          activeFilterId={filterId}
          onFilterChange={setFilterId}
          sortOptions={[
            { id: 'room_asc', label: 'Xếp: Phòng A-Z' },
            { id: 'debt_desc', label: 'Xếp: Nợ nhiều nhất' },
            { id: 'water_desc', label: 'Xếp: Dùng nước cao' },
          ]}
          activeSortId={sortId}
          onSortChange={setSortId}
          totalResults={households.length}
          filteredCount={filtered.length}
          onClearAll={() => {
            setSearchTerm('');
            setFilterId('all');
          }}
        />

        {/* Household Rows List */}
        {filtered.length === 0 ? (
          <EmptyState
            preset="no_search_results"
            description={`Không có hộ dân nào khớp với từ khóa "${searchTerm}" hoặc bộ lọc hiện tại.`}
            action={{
              label: 'Xóa bộ lọc tìm kiếm',
              onClick: () => {
                setSearchTerm('');
                setFilterId('all');
              },
            }}
          />
        ) : (
          <div className="space-y-1.5 overflow-y-auto max-h-[58vh] pr-0.5">
            {filtered.map((household) => {
              const status = !household.waterRecorded
                ? 'pending_water'
                : household.status;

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
                  onClick={() => {
                    onSelectHousehold(household);
                    onClose();
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
