/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { initialCommunity, initialHouseholds, initialProfile } from './data/mockData';
import { Household, CommunityContext, VillageHeadProfile } from './types';
import { Header } from './components/Header';
import { UrgentActionCards } from './components/UrgentActionCards';
import { MonthlyMoneyStrip } from './components/MonthlyMoneyStrip';
import { AttentionHouseholds } from './components/AttentionHouseholds';
import { WaterMeterModal } from './components/WaterMeterModal';
import { HouseholdDetailSheet } from './components/HouseholdDetailSheet';
import { QuickReminderModal } from './components/QuickReminderModal';
import { DirectorySheet } from './components/DirectorySheet';
import { PeriodModal } from './components/PeriodModal';
import { ProfileModal } from './components/ProfileModal';
import { CommunitySettingsDrawer } from './components/CommunitySettingsDrawer';
import { UISystemPlayground } from './components/UISystemPlayground';
import { BottomBar, TabType } from './components/BottomBar';
import {
  Alert,
  ToastContainer,
  ToastItem,
  ToastType,
  Dialog,
  LoadingOverlay,
} from './components/ui';

export default function App() {
  const [community, setCommunity] = useState<CommunityContext>(initialCommunity);
  const [households, setHouseholds] = useState<Household[]>(initialHouseholds);
  const [profile, setProfile] = useState<VillageHeadProfile>(initialProfile);

  // Active overlays/modals/drawers
  const [isWaterModalOpen, setIsWaterModalOpen] = useState(false);
  const [selectedHousehold, setSelectedHousehold] = useState<Household | null>(null);
  const [remindingHousehold, setRemindingHousehold] = useState<Household | null>(null);
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsDrawerOpen, setIsSettingsDrawerOpen] = useState(false);
  const [isPlaygroundOpen, setIsPlaygroundOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('home');

  // Loading & confirmation states
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('Đang xử lý...');
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: React.ReactNode;
    variant: 'danger' | 'warning' | 'info' | 'success';
    confirmLabel?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    variant: 'info',
    onConfirm: () => {},
  });

  // Dynamic alert banner state
  const [showAlertBanner, setShowAlertBanner] = useState(true);

  // Rich Toast Stack
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = (
    message: string,
    type: ToastType = 'success',
    title?: string
  ) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    const newToast: ToastItem = {
      id,
      message,
      type,
      title,
      duration: 3500,
    };
    setToasts((prev) => [...prev, newToast]);
  };

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 1. Water Reading Handler
  const handleSaveWaterReading = (
    householdId: string,
    currentNumber: number,
    cost: number = 0
  ) => {
    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.id === householdId) {
          const prevNum = h.waterPrevious || 0;
          const usage = Math.max(0, currentNumber - prevNum);
          const waterFee = usage * 12000;
          const newAmountDue = 80000 + waterFee; // 80k base (ve sinh + den) + nuoc
          return {
            ...h,
            waterRecorded: true,
            waterCurrent: currentNumber,
            waterUsage: usage,
            status: 'unpaid',
            amountDue: newAmountDue,
            remainingAmount: newAmountDue,
            note: `Đã ghi số nước: ${currentNumber} (+${usage} m³)`,
          };
        }
        return h;
      })
    );

    setCommunity((prev) => {
      const newWaterNeeded = Math.max(0, prev.waterNeededCount - 1);
      return {
        ...prev,
        waterRecordedCount: prev.totalHouseholds - newWaterNeeded,
        waterNeededCount: newWaterNeeded,
      };
    });

    showToast('Đã lưu số nước thành công!', 'success', 'Ghi nhận số nước');
  };

  // 2. Mark Household as Paid Handler
  const handleMarkPaid = (householdId: string) => {
    const target = households.find((h) => h.id === householdId);
    if (!target) return;

    const amountCollectedNow = target.remainingAmount;

    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.id === householdId) {
          return {
            ...h,
            status: 'paid',
            amountPaid: h.amountDue,
            remainingAmount: 0,
          };
        }
        return h;
      })
    );

    setCommunity((prev) => {
      const newUnpaid = Math.max(0, prev.unpaidHouseholdsCount - 1);
      const newCollected = prev.totalCollected + amountCollectedNow;
      const newRemaining = Math.max(0, prev.totalRemaining - amountCollectedNow);
      return {
        ...prev,
        paidHouseholdsCount: prev.paidHouseholdsCount + 1,
        unpaidHouseholdsCount: newUnpaid,
        totalCollected: newCollected,
        totalRemaining: newRemaining,
      };
    });

    showToast(`Đã thu đủ tiền phòng ${target.room}`, 'success', 'Thu tiền thành công');
  };

  // Batch action: Collect All Pending
  const handleCollectAllPending = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'Xác nhận thu tiền toàn bộ hộ còn nợ?',
      description: `Hành động này sẽ đánh dấu toàn bộ ${community.unpaidHouseholdsCount} hộ còn thiếu (${community.totalRemaining.toLocaleString('vi-VN')} đ) là đã nộp đủ tiền mặt/chuyển khoản cho Trưởng thôn.`,
      variant: 'warning',
      confirmLabel: 'Xác nhận thu tất cả',
      onConfirm: () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        setIsLoading(true);
        setLoadingText('Đang đồng bộ sổ thu tiền...');

        setTimeout(() => {
          setHouseholds((prev) =>
            prev.map((h) => ({
              ...h,
              status: 'paid',
              amountPaid: h.amountDue,
              remainingAmount: 0,
            }))
          );
          setCommunity((prev) => ({
            ...prev,
            paidHouseholdsCount: prev.totalHouseholds,
            unpaidHouseholdsCount: 0,
            totalCollected: prev.totalCollected + prev.totalRemaining,
            totalRemaining: 0,
          }));
          setIsLoading(false);
          showToast(
            'Đã cập nhật toàn bộ cư dân hoàn thành nộp tiền!',
            'success',
            'Sổ thu hoàn tất'
          );
        }, 500);
      },
    });
  };

  // Rollover Period action
  const handleRolloverPeriod = () => {
    setIsSettingsDrawerOpen(false);
    setConfirmDialog({
      isOpen: true,
      title: 'Chốt sổ kỳ thu & Khởi tạo kỳ kế tiếp?',
      description:
        'Sổ thu chi của kỳ hiện tại sẽ được lưu trữ và hệ thống sẽ mở kỳ thu mới với số nước lũy kế làm mốc ban đầu.',
      variant: 'danger',
      confirmLabel: 'Chốt sổ & Mở kỳ mới',
      onConfirm: () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        setIsLoading(true);
        setLoadingText('Đang sao lưu sổ kỳ cũ & khởi tạo kỳ 09/2026...');

        setTimeout(() => {
          setCommunity((prev) => ({
            ...prev,
            period: 'Tháng 09/2026',
            waterNeededCount: prev.totalHouseholds,
            waterRecordedCount: 0,
            unpaidHouseholdsCount: prev.totalHouseholds,
            paidHouseholdsCount: 0,
            totalCollected: 0,
            totalRemaining: 5460000,
          }));
          setHouseholds((prev) =>
            prev.map((h) => ({
              ...h,
              waterRecorded: false,
              waterPrevious: h.waterCurrent || h.waterPrevious || 100,
              waterCurrent: undefined,
              waterUsage: 0,
              status: 'unpaid',
              amountDue: 130000,
              amountPaid: 0,
              remainingAmount: 130000,
              note: 'Kỳ thu mới',
            }))
          );
          setIsLoading(false);
          showToast(
            'Đã chuyển sang kỳ thu Tháng 09/2026!',
            'info',
            'Kỳ mới bắt đầu'
          );
        }, 600);
      },
    });
  };

  // Export Ledger
  const handleExportLedger = () => {
    setIsSettingsDrawerOpen(false);
    setIsLoading(true);
    setLoadingText('Đang trích xuất báo cáo thu chi...');
    setTimeout(() => {
      setIsLoading(false);
      showToast(
        `Đã tạo file báo cáo sổ thu chi ${community.period} (42 hộ)!`,
        'success',
        'Xuất sổ thành công'
      );
    }, 450);
  };

  // Filter households needing water recording
  const unrecordedHouseholds = households.filter((h) => !h.waterRecorded);

  // Total pending actionable items
  const totalActionCount =
    community.waterNeededCount + community.unpaidHouseholdsCount;

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased flex flex-col">
      {/* Toast Notification Stack */}
      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />

      {/* Loading Overlay */}
      {isLoading && <LoadingOverlay message={loadingText} />}

      {/* Responsive Main Container */}
      <main
        id="truong-thon-app"
        className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-6 md:py-8 flex-1 flex flex-col"
      >
        {/* Core Screen Content */}
        <div className="flex-1 pb-24 md:pb-6 select-none space-y-5">
          {/* 1. Header with Operational Context, Logo & Actions */}
          <Header
            communityName={community.name}
            period={community.period}
            totalNeeded={totalActionCount}
            profile={profile}
            onPeriodClick={() => setIsPeriodModalOpen(true)}
            onOpenWaterModal={() => setIsWaterModalOpen(true)}
            onOpenDirectory={() => setIsDirectoryOpen(true)}
            onOpenProfile={() => setIsProfileModalOpen(true)}
            onOpenSettings={() => setIsSettingsDrawerOpen(true)}
          />

          {/* 2. Contextual Alert Banner */}
          {showAlertBanner && (
            <Alert
              variant={community.waterNeededCount > 0 ? 'warning' : 'success'}
              title={
                community.waterNeededCount > 0
                  ? `Nhắc nhở kỳ ${community.period}`
                  : `Tiến độ thu chi ${community.period}`
              }
              onClose={() => setShowAlertBanner(false)}
              action={
                community.waterNeededCount > 0
                  ? {
                      label: `Ghi nhanh ${community.waterNeededCount} đồng hồ nước`,
                      onClick: () => setIsWaterModalOpen(true),
                    }
                  : undefined
              }
            >
              {community.waterNeededCount > 0
                ? `Hiện còn ${community.waterNeededCount} hộ chưa ghi chỉ số nước sạch tháng này. Hạn chốt sổ là ngày 30.`
                : `Toàn bộ ${community.totalHouseholds} hộ dân đã được ghi chỉ số nước đầy đủ. Tổng đã thu ${community.totalCollected.toLocaleString('vi-VN')} đ.`}
            </Alert>
          )}

          {/* Responsive Layout Grid:
              - Mobile: Natural vertical rhythm
              - Tablet/Desktop: 2-column layout (Primary tasks on left, Attention list on right)
          */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Primary Action Column (Left on desktop) */}
            <div className="md:col-span-7 space-y-5">
              {/* Top Action Priority: CẦN LÀM */}
              <UrgentActionCards
                waterNeededCount={community.waterNeededCount}
                waterTotal={community.totalHouseholds}
                unpaidHouseholdsCount={community.unpaidHouseholdsCount}
                remainingAmount={community.totalRemaining}
                onOpenWaterModal={() => setIsWaterModalOpen(true)}
                onOpenUnpaidList={() => setIsDirectoryOpen(true)}
              />

              {/* Monthly Financial Summary: TIỀN THÁNG NÀY */}
              <MonthlyMoneyStrip
                totalCollected={community.totalCollected}
                totalRemaining={community.totalRemaining}
                paidCount={community.paidHouseholdsCount}
                unpaidCount={community.unpaidHouseholdsCount}
                totalHouseholds={community.totalHouseholds}
                onOpenLedger={() => setIsDirectoryOpen(true)}
              />
            </div>

            {/* Supporting Attention Column (Right on desktop) */}
            <div className="md:col-span-5 space-y-5">
              {/* Attention Household Action Cards */}
              <AttentionHouseholds
                households={households}
                onSelectHousehold={(h) => setSelectedHousehold(h)}
                onQuickCollect={(h, e) => {
                  e.stopPropagation();
                  handleMarkPaid(h.id);
                }}
                onQuickRemind={(h, e) => {
                  e.stopPropagation();
                  setRemindingHousehold(h);
                }}
                onOpenWaterModal={() => setIsWaterModalOpen(true)}
              />
            </div>
          </div>
        </div>

        {/* Clean, Light Bottom Navigation (Mobile only) */}
        <BottomBar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'contacts') {
              setIsDirectoryOpen(true);
            }
          }}
          pendingCount={totalActionCount}
          onQuickAction={() => setIsWaterModalOpen(true)}
          onOpenSettings={() => setIsSettingsDrawerOpen(true)}
        />

        {/* Interactive Overlays & Modals */}
        <WaterMeterModal
          isOpen={isWaterModalOpen}
          onClose={() => setIsWaterModalOpen(false)}
          unrecordedHouseholds={unrecordedHouseholds}
          onSaveReading={handleSaveWaterReading}
        />

        <HouseholdDetailSheet
          household={selectedHousehold}
          onClose={() => setSelectedHousehold(null)}
          onMarkPaid={handleMarkPaid}
          onOpenRemind={(h) => {
            setSelectedHousehold(null);
            setRemindingHousehold(h);
          }}
        />

        <QuickReminderModal
          household={remindingHousehold}
          onClose={() => setRemindingHousehold(null)}
        />

        <DirectorySheet
          isOpen={isDirectoryOpen}
          onClose={() => {
            setIsDirectoryOpen(false);
            setActiveTab('home');
          }}
          households={households}
          onSelectHousehold={(h) => setSelectedHousehold(h)}
        />

        <PeriodModal
          isOpen={isPeriodModalOpen}
          onClose={() => setIsPeriodModalOpen(false)}
          currentPeriod={community.period}
          onSelectPeriod={(p) => {
            setCommunity((prev) => ({ ...prev, period: p }));
            showToast(`Đã chuyển sang ${p}`, 'info');
          }}
        />

        <ProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          profile={profile}
          onSaveProfile={(updated) => {
            setProfile(updated);
            showToast('Đã lưu thông tin Trưởng thôn!', 'success');
          }}
        />

        {/* Off-canvas Settings Drawer */}
        <CommunitySettingsDrawer
          isOpen={isSettingsDrawerOpen}
          onClose={() => setIsSettingsDrawerOpen(false)}
          community={community}
          profile={profile}
          onTriggerBatchReminder={handleCollectAllPending}
          onOpenConfirmDialog={handleRolloverPeriod}
          onExportReport={handleExportLedger}
          onOpenPlayground={() => {
            setIsSettingsDrawerOpen(false);
            setIsPlaygroundOpen(true);
          }}
        />

        {/* Development UI System Playground */}
        <UISystemPlayground
          isOpen={isPlaygroundOpen}
          onClose={() => setIsPlaygroundOpen(false)}
          onShowToast={(msg, type, title) => showToast(msg, type, title)}
        />

        {/* Confirmation Dialog */}
        <Dialog
          isOpen={confirmDialog.isOpen}
          onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={confirmDialog.onConfirm}
          title={confirmDialog.title}
          description={confirmDialog.description}
          variant={confirmDialog.variant}
          confirmLabel={confirmDialog.confirmLabel}
        />
      </main>
    </div>
  );
}

