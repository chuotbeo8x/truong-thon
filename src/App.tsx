/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { initialCommunity, initialHouseholds } from './data/mockData';
import { Household, CommunityContext } from './types';
import { Header } from './components/Header';
import { UrgentActionCards } from './components/UrgentActionCards';
import { MonthlyMoneyStrip } from './components/MonthlyMoneyStrip';
import { AttentionHouseholds } from './components/AttentionHouseholds';
import { WaterMeterModal } from './components/WaterMeterModal';
import { HouseholdDetailSheet } from './components/HouseholdDetailSheet';
import { QuickReminderModal } from './components/QuickReminderModal';
import { DirectorySheet } from './components/DirectorySheet';
import { PeriodModal } from './components/PeriodModal';
import { BottomBar, TabType } from './components/BottomBar';
import { Smartphone, Check, BellRing } from 'lucide-react';

export default function App() {
  const [community, setCommunity] = useState<CommunityContext>(initialCommunity);
  const [households, setHouseholds] = useState<Household[]>(initialHouseholds);

  // Active overlays/modals
  const [isWaterModalOpen, setIsWaterModalOpen] = useState(false);
  const [selectedHousehold, setSelectedHousehold] = useState<Household | null>(null);
  const [remindingHousehold, setRemindingHousehold] = useState<Household | null>(null);
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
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

    showToast('Đã lưu số nước thành công!');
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

    showToast(`Đã ghi nhận thu tiền phòng ${target.room}`);
  };

  // Filter households needing water recording
  const unrecordedHouseholds = households.filter((h) => !h.waterRecorded);

  // Total pending actionable items
  const totalActionCount =
    community.waterNeededCount + community.unpaidHouseholdsCount;

  return (
    <div className="min-h-screen bg-[#E5E7EB] py-0 sm:py-8 px-0 sm:px-4 flex flex-col items-center justify-center font-sans antialiased">
      {/* Visual device wrapper for authentic Professional Polish 390px mobile presentation */}
      <main
        id="truong-thon-mobile-app"
        className="w-full max-w-[390px] min-h-screen sm:min-h-[740px] sm:max-h-[820px] bg-white text-slate-900 sm:rounded-[48px] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)] overflow-hidden relative flex flex-col border-0 sm:border-[10px] sm:border-slate-900"
      >
        {/* Status Bar Area */}
        <div className="flex justify-between items-center px-8 pt-4 pb-2 bg-white z-20 select-none">
          <span className="text-xs font-bold text-slate-400">9:41</span>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-2 bg-slate-200 rounded-full" />
            <div className="w-4 h-2 bg-slate-800 rounded-full" />
          </div>
        </div>

        {/* Scrollable Core Screen Content */}
        <div className="flex-1 overflow-y-auto pb-28 select-none space-y-4">
          {/* 1. Header with Operational Context & Brand */}
          <Header
            communityName={community.name}
            period={community.period}
            totalNeeded={totalActionCount}
            onPeriodClick={() => setIsPeriodModalOpen(true)}
          />

          {/* 2. Top Action Priority: CẦN LÀM (Hero Action Cards) */}
          <UrgentActionCards
            waterNeededCount={community.waterNeededCount}
            waterTotal={community.totalHouseholds}
            unpaidHouseholdsCount={community.unpaidHouseholdsCount}
            remainingAmount={community.totalRemaining}
            onOpenWaterModal={() => setIsWaterModalOpen(true)}
            onOpenUnpaidList={() => setIsDirectoryOpen(true)}
          />

          {/* 3. Monthly Financial Summary: TIỀN THÁNG NÀY (Compact & Clear) */}
          <MonthlyMoneyStrip
            totalCollected={community.totalCollected}
            totalRemaining={community.totalRemaining}
            paidCount={community.paidHouseholdsCount}
            unpaidCount={community.unpaidHouseholdsCount}
            totalHouseholds={community.totalHouseholds}
            onOpenLedger={() => setIsDirectoryOpen(true)}
          />

          {/* 4. Attention Household Action Cards */}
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

        {/* 5. Ergonomic Minimal Bottom Bar Navigation & Quick Action */}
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
        />

        {/* Interactive Overlays */}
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
          onSelectPeriod={(p) =>
            setCommunity((prev) => ({ ...prev, period: p }))
          }
        />

        {/* Toast Notification for quick actions */}
        {toastMessage && (
          <div className="absolute top-14 left-4 right-4 z-50 animate-in slide-in-from-top-4 duration-200">
            <div className="bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center justify-between text-xs font-bold border border-slate-800">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{toastMessage}</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
