/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { createInitialCommunityState } from './data/mockData';
import {
  CommunityState,
  ExpenseCategory,
  FeeConfig,
  Household,
  PaymentMethod,
  PeriodLedger,
  VillageHeadProfile,
} from './types';
import {
  computeHouseholdBreakdown,
  computePeriodSummary,
  generateLedgerCSV,
  generateZaloSummaryReport,
  rolloverPeriod,
} from './utils/ledger';
import {
  clearCommunityState,
  copyToClipboard,
  downloadTextFile,
  exportStateToJsonFile,
  loadCommunityState,
  parseImportedState,
  saveCommunityState,
} from './utils/storage';
import { formatVND } from './utils/format';
import { Header } from './components/Header';
import { UrgentActionCards } from './components/UrgentActionCards';
import { MonthlyMoneyStrip } from './components/MonthlyMoneyStrip';
import { AttentionHouseholds } from './components/AttentionHouseholds';
import { WaterMeterModal } from './components/WaterMeterModal';
import { HouseholdDetailSheet } from './components/HouseholdDetailSheet';
import { QuickReminderModal } from './components/QuickReminderModal';
import { DirectorySheet } from './components/DirectorySheet';
import { HouseholdFormModal } from './components/HouseholdFormModal';
import { ExpensesSheet } from './components/ExpensesSheet';
import { PeriodModal } from './components/PeriodModal';
import { ProfileModal } from './components/ProfileModal';
import { CommunitySettingsDrawer } from './components/CommunitySettingsDrawer';
import { BottomBar, TabType } from './components/BottomBar';
import {
  Alert,
  ToastAction,
  ToastContainer,
  ToastItem,
  ToastType,
  Dialog,
  LoadingOverlay,
} from './components/ui';

const UISystemPlayground = import.meta.env.DEV
  ? React.lazy(() =>
      import('./components/UISystemPlayground').then((m) => ({
        default: m.UISystemPlayground,
      }))
    )
  : null;

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export default function App() {
  const [state, setState] = useState<CommunityState>(() =>
    loadCommunityState(createInitialCommunityState)
  );

  // Active overlays/modals/drawers
  const [waterModal, setWaterModal] = useState<{
    isOpen: boolean;
    mode: 'record' | 'review';
    initialHouseholdId?: string;
  }>({
    isOpen: false,
    mode: 'record',
  });

  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string | null>(
    null
  );
  const [remindingHouseholdId, setRemindingHouseholdId] = useState<
    string | null
  >(null);
  const [directoryState, setDirectoryState] = useState<{
    isOpen: boolean;
    initialFilter: string;
  }>({
    isOpen: false,
    initialFilter: 'all',
  });
  const [householdForm, setHouseholdForm] = useState<{
    isOpen: boolean;
    editingHouseholdId: string | null;
  }>({
    isOpen: false,
    editingHouseholdId: null,
  });

  const [isExpensesOpen, setIsExpensesOpen] = useState(false);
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

  const showToast = useCallback(
    (
      message: string,
      type: ToastType = 'success',
      title?: string,
      action?: ToastAction,
      duration: number = 3800
    ) => {
      const id = createId('toast');
      setToasts((prev) => [
        ...prev,
        { id, message, type, title, action, duration },
      ]);
    },
    []
  );

  const handleDismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Auto-persist to localStorage
  useEffect(() => {
    const result = saveCommunityState(state);
    if (!result.ok && result.error) {
      showToast(result.error, 'error', 'Lỗi lưu dữ liệu cục bộ');
    }
  }, [state, showToast]);

  // Derived active ledger & single-source-of-truth summary
  const activePeriod: PeriodLedger = useMemo(() => {
    return (
      state.periods[state.activePeriodId] || Object.values(state.periods)[0]
    );
  }, [state.periods, state.activePeriodId]);

  const summary = useMemo(
    () => computePeriodSummary(activePeriod),
    [activePeriod]
  );

  const isClosed = activePeriod.status === 'closed';

  const selectedHousehold = useMemo(
    () =>
      selectedHouseholdId
        ? activePeriod.households.find((h) => h.id === selectedHouseholdId) ??
          null
        : null,
    [activePeriod.households, selectedHouseholdId]
  );

  const remindingHousehold = useMemo(
    () =>
      remindingHouseholdId
        ? activePeriod.households.find((h) => h.id === remindingHouseholdId) ??
          null
        : null,
    [activePeriod.households, remindingHouseholdId]
  );

  const editingHousehold = useMemo(
    () =>
      householdForm.editingHouseholdId
        ? activePeriod.households.find(
            (h) => h.id === householdForm.editingHouseholdId
          ) ?? null
        : null,
    [activePeriod.households, householdForm.editingHouseholdId]
  );

  const updateActivePeriod = useCallback(
    (updater: (period: PeriodLedger) => PeriodLedger) => {
      setState((prev) => {
        const current = prev.periods[prev.activePeriodId];
        if (!current) return prev;
        return {
          ...prev,
          periods: {
            ...prev.periods,
            [prev.activePeriodId]: updater(current),
          },
        };
      });
    },
    []
  );

  // 1. Water Reading Save Handler
  const handleSaveWaterReading = useCallback(
    (householdId: string, currentNumber: number) => {
      const target = activePeriod.households.find((h) => h.id === householdId);
      if (!target || activePeriod.status === 'closed') return;
      const usage = Math.max(0, currentNumber - target.waterPrevious);

      updateActivePeriod((period) => ({
        ...period,
        households: period.households.map((h) =>
          h.id === householdId
            ? {
                ...h,
                waterRecorded: true,
                waterCurrent: currentNumber,
                waterUsage: Math.max(0, currentNumber - h.waterPrevious),
              }
            : h
        ),
      }));

      showToast(
        `Phòng ${target.room}: ${currentNumber} m³ (dùng +${usage} m³)`,
        'success',
        'Đã lưu chỉ số nước'
      );
    },
    [activePeriod.households, activePeriod.status, updateActivePeriod, showToast]
  );

  // 2. Payment Handlers (Full, Partial, Delete/Undo)
  const handleDeletePayment = useCallback(
    (householdId: string, paymentId: string, isUndo: boolean = false) => {
      updateActivePeriod((period) => ({
        ...period,
        households: period.households.map((h) =>
          h.id === householdId
            ? {
                ...h,
                payments: h.payments.filter((p) => p.id !== paymentId),
              }
            : h
        ),
      }));

      showToast(
        isUndo ? 'Đã hoàn tác lần thu tiền vừa rồi' : 'Đã xóa giao dịch thu',
        'info'
      );
    },
    [updateActivePeriod, showToast]
  );

  const handleAddPayment = useCallback(
    (
      householdId: string,
      amount: number,
      method: PaymentMethod,
      note?: string
    ) => {
      const target = activePeriod.households.find((h) => h.id === householdId);
      if (!target || activePeriod.status === 'closed' || !target.waterRecorded) {
        return;
      }

      const paymentId = createId('pay');
      updateActivePeriod((period) => ({
        ...period,
        households: period.households.map((h) =>
          h.id === householdId
            ? {
                ...h,
                payments: [
                  ...h.payments,
                  {
                    id: paymentId,
                    amount,
                    method,
                    paidAt: new Date().toISOString(),
                    note,
                  },
                ],
              }
            : h
        ),
      }));

      showToast(
        `Đã thu ${formatVND(amount)} phòng ${target.room}`,
        'success',
        'Ghi nhận thu tiền',
        {
          label: 'Hoàn tác',
          onClick: () => handleDeletePayment(householdId, paymentId, true),
        },
        4500
      );
    },
    [
      activePeriod.households,
      activePeriod.status,
      updateActivePeriod,
      showToast,
      handleDeletePayment,
    ]
  );

  const handleQuickCollect = useCallback(
    (household: Household, e: React.MouseEvent) => {
      e.stopPropagation();
      if (activePeriod.status === 'closed' || !household.waterRecorded) return;
      const breakdown = computeHouseholdBreakdown(
        household,
        activePeriod.feeConfig
      );
      if (breakdown.remainingAmount <= 0) return;

      handleAddPayment(
        household.id,
        breakdown.remainingAmount,
        'cash',
        'Thu nhanh trên danh sách'
      );
    },
    [activePeriod.status, activePeriod.feeConfig, handleAddPayment]
  );

  // 3. Extra Fees / Deductions
  const handleAddExtraFee = useCallback(
    (householdId: string, label: string, amount: number) => {
      updateActivePeriod((period) => ({
        ...period,
        households: period.households.map((h) =>
          h.id === householdId
            ? {
                ...h,
                extraFees: [
                  ...(h.extraFees ?? []),
                  { id: createId('ef'), label, amount },
                ],
              }
            : h
        ),
      }));
      showToast(`Đã cập nhật khoản điều chỉnh "${label}"`, 'success');
    },
    [updateActivePeriod, showToast]
  );

  const handleDeleteExtraFee = useCallback(
    (householdId: string, extraFeeId: string) => {
      updateActivePeriod((period) => ({
        ...period,
        households: period.households.map((h) =>
          h.id === householdId
            ? {
                ...h,
                extraFees: (h.extraFees ?? []).filter(
                  (item) => item.id !== extraFeeId
                ),
              }
            : h
        ),
      }));
      showToast('Đã xóa khoản phụ thu / giảm trừ', 'info');
    },
    [updateActivePeriod, showToast]
  );

  // 4. Household CRUD
  const handleSaveHousehold = useCallback(
    (data: {
      room: string;
      residentName: string;
      phone?: string;
      active: boolean;
      exemptFixedFees: boolean;
      waterPrevious: number;
      note?: string;
    }) => {
      if (householdForm.editingHouseholdId) {
        const targetId = householdForm.editingHouseholdId;
        updateActivePeriod((period) => ({
          ...period,
          households: period.households.map((h) => {
            if (h.id !== targetId) return h;
            const nextWaterCurrent =
              h.waterRecorded && h.waterCurrent !== undefined
                ? Math.max(data.waterPrevious, h.waterCurrent)
                : h.waterCurrent;
            const nextWaterUsage =
              h.waterRecorded && nextWaterCurrent !== undefined
                ? Math.max(0, nextWaterCurrent - data.waterPrevious)
                : h.waterUsage;

            return {
              ...h,
              room: data.room,
              residentName: data.residentName,
              phone: data.phone,
              active: data.active,
              exemptFixedFees: data.exemptFixedFees,
              waterPrevious: data.waterPrevious,
              waterCurrent: data.active
                ? nextWaterCurrent
                : data.waterPrevious,
              waterUsage: data.active ? nextWaterUsage : 0,
              waterRecorded: data.active ? h.waterRecorded : true,
              note: data.note,
            };
          }),
        }));
        showToast(`Đã cập nhật thông tin phòng ${data.room}`, 'success');
      } else {
        const newHousehold: Household = {
          id: createId('h'),
          room: data.room,
          residentName: data.residentName,
          phone: data.phone,
          active: data.active,
          exemptFixedFees: data.exemptFixedFees,
          waterPrevious: data.waterPrevious,
          waterRecorded: !data.active,
          waterCurrent: data.active ? undefined : data.waterPrevious,
          waterUsage: data.active ? undefined : 0,
          payments: [],
          note: data.note,
        };
        updateActivePeriod((period) => ({
          ...period,
          households: [...period.households, newHousehold],
        }));
        showToast(`Đã thêm phòng ${data.room} vào sổ bộ`, 'success');
      }
    },
    [householdForm.editingHouseholdId, updateActivePeriod, showToast]
  );

  const handleRequestDeleteHousehold = useCallback(
    (householdId: string) => {
      const target = activePeriod.households.find((h) => h.id === householdId);
      if (!target) return;

      setConfirmDialog({
        isOpen: true,
        title: `Xóa phòng ${target.room} (${target.residentName})?`,
        description:
          'Hộ này sẽ bị xóa khỏi sổ kỳ hiện tại. Nếu chỉ tạm vắng hoặc chưa có người thuê, bạn có thể tắt công tắc "Đang có người sinh hoạt" thay vì xóa.',
        variant: 'danger',
        confirmLabel: 'Xóa hộ',
        onConfirm: () => {
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
          setHouseholdForm({ isOpen: false, editingHouseholdId: null });
          if (selectedHouseholdId === householdId) {
            setSelectedHouseholdId(null);
          }
          updateActivePeriod((period) => ({
            ...period,
            households: period.households.filter((h) => h.id !== householdId),
          }));
          showToast(`Đã xóa phòng ${target.room} khỏi sổ`, 'info');
        },
      });
    },
    [activePeriod.households, selectedHouseholdId, updateActivePeriod, showToast]
  );

  // 5. Expenses & Opening Balance
  const handleUpdateOpeningBalance = useCallback(
    (amount: number) => {
      updateActivePeriod((period) => ({
        ...period,
        openingBalance: Math.max(0, amount),
      }));
      showToast('Đã cập nhật tồn quỹ đầu kỳ', 'success');
    },
    [updateActivePeriod, showToast]
  );

  const handleAddExpense = useCallback(
    (data: {
      title: string;
      category: ExpenseCategory;
      amount: number;
      date: string;
      note?: string;
    }) => {
      updateActivePeriod((period) => ({
        ...period,
        expenses: [
          ...period.expenses,
          {
            id: createId('exp'),
            ...data,
          },
        ],
      }));
      showToast(`Đã ghi khoản chi "${data.title}"`, 'success');
    },
    [updateActivePeriod, showToast]
  );

  const handleDeleteExpense = useCallback(
    (expenseId: string) => {
      updateActivePeriod((period) => ({
        ...period,
        expenses: period.expenses.filter((e) => e.id !== expenseId),
      }));
      showToast('Đã xóa khoản chi chung', 'info');
    },
    [updateActivePeriod, showToast]
  );

  // 6. Reminder Tracking
  const handleReminderCopied = useCallback(
    (householdId: string) => {
      const nowIso = new Date().toISOString();
      updateActivePeriod((period) => ({
        ...period,
        households: period.households.map((h) =>
          h.id === householdId ? { ...h, lastReminderDate: nowIso } : h
        ),
      }));
      showToast('Đã sao chép tin nhắn Zalo & ghi nhận ngày nhắc', 'success');
    },
    [updateActivePeriod, showToast]
  );

  // 7. Settings & Batch Actions
  const handleSaveSettings = useCallback(
    (communityName: string, feeConfig: FeeConfig) => {
      setState((prev) => {
        const current = prev.periods[prev.activePeriodId];
        if (!current || current.status === 'closed') return prev;
        return {
          ...prev,
          name: communityName,
          periods: {
            ...prev.periods,
            [prev.activePeriodId]: {
              ...current,
              feeConfig,
            },
          },
        };
      });
      showToast(
        'Đã lưu cài đặt khu dân cư & biểu phí mới',
        'success',
        'Cập nhật thành công'
      );
    },
    [showToast]
  );

  const handleCollectAllRecorded = useCallback(() => {
    if (isClosed || summary.unpaidHouseholdsCount === 0) return;

    setConfirmDialog({
      isOpen: true,
      title: 'Xác nhận thu đủ các hộ đã ghi số nước?',
      description: `Hệ thống sẽ ghi nhận đã thu đủ cho ${summary.unpaidHouseholdsCount} hộ đã chốt số nước còn nợ (${formatVND(
        summary.totalRemaining
      )}). Các hộ chưa ghi nước (${summary.waterNeededCount} hộ) vẫn được giữ nguyên để ghi sau.`,
      variant: 'warning',
      confirmLabel: 'Xác nhận thu tất cả',
      onConfirm: () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        const paidAt = new Date().toISOString();
        updateActivePeriod((period) => ({
          ...period,
          households: period.households.map((h) => {
            if (!h.active || !h.waterRecorded) return h;
            const breakdown = computeHouseholdBreakdown(h, period.feeConfig);
            if (breakdown.remainingAmount <= 0) return h;
            return {
              ...h,
              payments: [
                ...h.payments,
                {
                  id: createId('pay'),
                  amount: breakdown.remainingAmount,
                  method: 'cash',
                  paidAt,
                  note: 'Thu hàng loạt cuối kỳ',
                },
              ],
            };
          }),
        }));
        showToast(
          'Đã cập nhật thu đủ cho toàn bộ hộ đã chốt số nước!',
          'success',
          'Sổ thu hoàn tất'
        );
      },
    });
  }, [
    isClosed,
    summary.unpaidHouseholdsCount,
    summary.totalRemaining,
    summary.waterNeededCount,
    updateActivePeriod,
    showToast,
  ]);

  // 8. Rollover Period
  const handleRolloverPeriod = useCallback(() => {
    if (isClosed) return;
    setIsSettingsDrawerOpen(false);

    const warningDetail =
      summary.totalActionCount > 0
        ? `Lưu ý: Kỳ ${activePeriod.label} vẫn còn ${summary.waterNeededCount} hộ chưa ghi nước và ${summary.unpaidHouseholdsCount} hộ chưa nộp tiền. `
        : '';

    setConfirmDialog({
      isOpen: true,
      title: `Chốt sổ ${activePeriod.label} & Mở kỳ mới?`,
      description: `${warningDetail}Sổ kỳ hiện tại sẽ được lưu trữ chỉ đọc, tồn quỹ ${formatVND(
        summary.closingBalance
      )} và chỉ số đồng hồ nước cuối kỳ sẽ được chuyển sang kỳ tiếp theo.`,
      variant: 'danger',
      confirmLabel: 'Chốt sổ & Mở kỳ mới',
      onConfirm: () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        setIsLoading(true);
        setLoadingText(`Đang chốt sổ ${activePeriod.label} & khởi tạo kỳ mới...`);

        window.setTimeout(() => {
          const { closedPeriod, nextPeriod } = rolloverPeriod(activePeriod);
          setState((prev) => ({
            ...prev,
            activePeriodId: nextPeriod.id,
            periods: {
              ...prev.periods,
              [closedPeriod.id]: closedPeriod,
              [nextPeriod.id]: nextPeriod,
            },
          }));
          setIsLoading(false);
          showToast(
            `Đã chốt ${closedPeriod.label} và mở ${nextPeriod.label}!`,
            'info',
            'Kỳ mới bắt đầu'
          );
        }, 350);
      },
    });
  }, [
    isClosed,
    activePeriod,
    summary.totalActionCount,
    summary.waterNeededCount,
    summary.unpaidHouseholdsCount,
    summary.closingBalance,
    showToast,
  ]);

  // 9. Export CSV, Zalo Summary, JSON Backup/Restore/Reset
  const handleExportCsv = useCallback(() => {
    const csv = generateLedgerCSV(activePeriod, state.name);
    downloadTextFile(
      `so-thu-chi-${activePeriod.id}.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
    showToast(
      `Đã tải xuống file so-thu-chi-${activePeriod.id}.csv (${summary.totalHouseholds} hộ)`,
      'success',
      'Xuất CSV thành công'
    );
  }, [activePeriod, state.name, summary.totalHouseholds, showToast]);

  const handleCopySummaryReport = useCallback(async () => {
    const text = generateZaloSummaryReport(
      activePeriod,
      state.name,
      state.profile
    );
    const ok = await copyToClipboard(text);
    if (ok) {
      showToast(
        `Đã sao chép báo cáo thu chi ${activePeriod.label} để dán lên nhóm Zalo`,
        'success',
        'Sao chép báo cáo thành công'
      );
    } else {
      showToast('Không thể truy cập clipboard trình duyệt', 'error');
    }
  }, [activePeriod, state.name, state.profile, showToast]);

  const handleBackupJson = useCallback(() => {
    exportStateToJsonFile(state);
    showToast('Đã tải file sao lưu JSON thành công', 'success');
  }, [state, showToast]);

  const handleRestoreJson = useCallback(
    (raw: string) => {
      const parsed = parseImportedState(raw);
      if (!parsed) {
        showToast(
          'File sao lưu không hợp lệ hoặc bị hỏng cấu trúc.',
          'error',
          'Khôi phục thất bại'
        );
        return;
      }
      setState(parsed);
      setIsSettingsDrawerOpen(false);
      showToast('Đã khôi phục toàn bộ sổ bộ từ file sao lưu!', 'success');
    },
    [showToast]
  );

  const handleResetSampleData = useCallback(() => {
    setIsSettingsDrawerOpen(false);
    setConfirmDialog({
      isOpen: true,
      title: 'Khôi phục dữ liệu mẫu ban đầu?',
      description:
        'Toàn bộ dữ liệu bạn đã nhập hoặc chỉnh sửa trên trình duyệt này sẽ được đưa về bộ dữ liệu mẫu ban đầu.',
      variant: 'warning',
      confirmLabel: 'Khôi phục dữ liệu mẫu',
      onConfirm: () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        clearCommunityState();
        setState(createInitialCommunityState());
        showToast('Đã khôi phục dữ liệu mẫu ban đầu', 'info');
      },
    });
  }, [showToast]);

  // 10. Save Profile
  const handleSaveProfile = useCallback(
    (updated: VillageHeadProfile) => {
      setState((prev) => ({
        ...prev,
        profile: updated,
      }));
      showToast('Đã lưu thông tin Trưởng thôn & VietQR!', 'success');
    },
    [showToast]
  );

  const openWaterModal = (
    mode: 'record' | 'review',
    initialHouseholdId?: string
  ) => {
    setWaterModal({
      isOpen: true,
      mode,
      initialHouseholdId,
    });
  };

  const openDirectory = (filter: string = 'all') => {
    setDirectoryState({ isOpen: true, initialFilter: filter });
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased flex flex-col">
      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />
      {isLoading && <LoadingOverlay message={loadingText} />}

      <main
        id="truong-thon-app"
        className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-6 md:py-8 flex-1 flex flex-col"
      >
        <div className="flex-1 pb-24 md:pb-6 space-y-5">
          {/* 1. Header */}
          <Header
            communityName={state.name}
            period={activePeriod.label}
            isClosedPeriod={isClosed}
            totalNeeded={summary.totalActionCount}
            profile={state.profile}
            onPeriodClick={() => setIsPeriodModalOpen(true)}
            onOpenWaterModal={() => openWaterModal('record')}
            onOpenDirectory={() => openDirectory('all')}
            onOpenExpenses={() => setIsExpensesOpen(true)}
            onOpenProfile={() => setIsProfileModalOpen(true)}
            onOpenSettings={() => setIsSettingsDrawerOpen(true)}
          />

          {/* 2. Contextual Alert Banner */}
          {showAlertBanner && (
            <Alert
              variant={
                isClosed
                  ? 'info'
                  : summary.waterNeededCount > 0
                  ? 'warning'
                  : 'success'
              }
              title={
                isClosed
                  ? `Đang xem sổ lưu trữ ${activePeriod.label}`
                  : summary.waterNeededCount > 0
                  ? `Nhắc nhở kỳ ${activePeriod.label}`
                  : `Tiến độ thu chi ${activePeriod.label}`
              }
              onClose={() => setShowAlertBanner(false)}
              action={
                !isClosed && summary.waterNeededCount > 0
                  ? {
                      label: `Ghi nhanh ${summary.waterNeededCount} đồng hồ nước`,
                      onClick: () => openWaterModal('record'),
                    }
                  : isClosed
                  ? {
                      label: 'Quay về kỳ mới nhất',
                      onClick: () => {
                        const latest = Object.values(state.periods).sort(
                          (a, b) => b.id.localeCompare(a.id)
                        )[0];
                        if (latest) {
                          setState((prev) => ({
                            ...prev,
                            activePeriodId: latest.id,
                          }));
                        }
                      },
                    }
                  : undefined
              }
            >
              {isClosed
                ? `Kỳ ${activePeriod.label} đã được chốt sổ và khóa chỉnh sửa. Tổng đã thu ${formatVND(
                    summary.totalCollected
                  )}, tồn quỹ chuyển kỳ sau ${formatVND(summary.closingBalance)}.`
                : summary.waterNeededCount > 0
                ? `Hiện còn ${summary.waterNeededCount} hộ chưa ghi chỉ số nước sạch tháng này. Hạn chốt sổ là ngày ${activePeriod.feeConfig.dueDay}.`
                : `Toàn bộ ${summary.totalHouseholds} hộ dân đang ở đã được ghi chỉ số nước đầy đủ. Tổng đã thu ${formatVND(
                    summary.totalCollected
                  )}.`}
            </Alert>
          )}

          {/* Main 2-column Responsive Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-6 space-y-5">
              <UrgentActionCards
                waterNeededCount={summary.waterNeededCount}
                waterTotal={summary.totalHouseholds}
                unpaidHouseholdsCount={summary.unpaidHouseholdsCount}
                remainingAmount={summary.totalRemaining}
                isClosed={isClosed}
                onOpenWaterModal={() => openWaterModal('record')}
                onOpenWaterReview={() => openWaterModal('review')}
                onOpenUnpaidList={() => openDirectory('unpaid')}
              />

              <MonthlyMoneyStrip
                openingBalance={activePeriod.openingBalance}
                totalCollected={summary.totalCollected}
                totalRemaining={summary.totalRemaining}
                totalExpenses={summary.totalExpenses}
                closingBalance={summary.closingBalance}
                paidCount={summary.paidHouseholdsCount}
                unpaidCount={summary.unpaidHouseholdsCount}
                totalHouseholds={summary.totalHouseholds}
                onOpenLedger={() => openDirectory('all')}
                onOpenExpenses={() => setIsExpensesOpen(true)}
              />
            </div>

            <div className="md:col-span-6 space-y-5">
              <AttentionHouseholds
                households={activePeriod.households}
                totalActiveHouseholds={summary.totalHouseholds}
                feeConfig={activePeriod.feeConfig}
                isClosed={isClosed}
                onSelectHousehold={(h) => setSelectedHouseholdId(h.id)}
                onQuickCollect={handleQuickCollect}
                onQuickRemind={(h, e) => {
                  e.stopPropagation();
                  setRemindingHouseholdId(h.id);
                }}
                onOpenWaterForHousehold={(id) => openWaterModal('record', id)}
              />
            </div>
          </div>
        </div>

        {/* Bottom Navigation (Mobile only) */}
        <BottomBar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'contacts') {
              openDirectory('all');
            }
          }}
          pendingCount={summary.totalActionCount}
          isClosedPeriod={isClosed}
          onQuickAction={() =>
            openWaterModal(
              isClosed || summary.waterNeededCount === 0 ? 'review' : 'record'
            )
          }
          onOpenExpenses={() => setIsExpensesOpen(true)}
          onOpenSettings={() => setIsSettingsDrawerOpen(true)}
        />

        {/* Water Meter Modal */}
        <WaterMeterModal
          isOpen={waterModal.isOpen}
          onClose={() =>
            setWaterModal((prev) => ({ ...prev, isOpen: false }))
          }
          mode={waterModal.mode}
          initialHouseholdId={waterModal.initialHouseholdId}
          households={activePeriod.households}
          feeConfig={activePeriod.feeConfig}
          isClosed={isClosed}
          onSwitchMode={(mode) =>
            setWaterModal((prev) => ({
              ...prev,
              mode,
              initialHouseholdId: undefined,
            }))
          }
          onSaveReading={handleSaveWaterReading}
        />

        {/* Household Detail Sheet */}
        <HouseholdDetailSheet
          household={selectedHousehold}
          ledger={activePeriod}
          onClose={() => setSelectedHouseholdId(null)}
          onAddPayment={handleAddPayment}
          onDeletePayment={(hid, pid) => handleDeletePayment(hid, pid, false)}
          onAddExtraFee={handleAddExtraFee}
          onDeleteExtraFee={handleDeleteExtraFee}
          onOpenRemind={(h) => {
            setSelectedHouseholdId(null);
            setRemindingHouseholdId(h.id);
          }}
          onOpenWaterForHousehold={(id) => {
            const target = activePeriod.households.find((h) => h.id === id);
            setSelectedHouseholdId(null);
            openWaterModal(
              target?.waterRecorded ? 'review' : 'record',
              id
            );
          }}
          onEditHousehold={(h) =>
            setHouseholdForm({ isOpen: true, editingHouseholdId: h.id })
          }
        />

        {/* Quick Reminder Modal + VietQR */}
        <QuickReminderModal
          household={remindingHousehold}
          ledger={activePeriod}
          communityName={state.name}
          profile={state.profile}
          onClose={() => setRemindingHouseholdId(null)}
          onReminderCopied={handleReminderCopied}
        />

        {/* Directory Sheet */}
        <DirectorySheet
          isOpen={directoryState.isOpen}
          onClose={() => {
            setDirectoryState((prev) => ({ ...prev, isOpen: false }));
            setActiveTab('home');
          }}
          communityName={state.name}
          ledger={activePeriod}
          initialFilter={directoryState.initialFilter}
          onSelectHousehold={(h) => setSelectedHouseholdId(h.id)}
          onAddHousehold={() =>
            setHouseholdForm({ isOpen: true, editingHouseholdId: null })
          }
          onQuickCollect={handleQuickCollect}
          onQuickRemind={(h, e) => {
            e.stopPropagation();
            setRemindingHouseholdId(h.id);
          }}
          onOpenWaterForHousehold={(id) => openWaterModal('record', id)}
        />

        {/* Household Add/Edit Modal */}
        <HouseholdFormModal
          isOpen={householdForm.isOpen}
          onClose={() =>
            setHouseholdForm({ isOpen: false, editingHouseholdId: null })
          }
          editingHousehold={editingHousehold}
          existingRooms={activePeriod.households.map((h) => h.room)}
          isClosed={isClosed}
          onSave={handleSaveHousehold}
          onDelete={handleRequestDeleteHousehold}
        />

        {/* Expenses & Fund Sheet */}
        <ExpensesSheet
          isOpen={isExpensesOpen}
          onClose={() => {
            setIsExpensesOpen(false);
            setActiveTab('home');
          }}
          communityName={state.name}
          ledger={activePeriod}
          profile={state.profile}
          onUpdateOpeningBalance={handleUpdateOpeningBalance}
          onAddExpense={handleAddExpense}
          onDeleteExpense={handleDeleteExpense}
          onCopySummaryReport={handleCopySummaryReport}
        />

        {/* Period Selector Modal */}
        <PeriodModal
          isOpen={isPeriodModalOpen}
          onClose={() => setIsPeriodModalOpen(false)}
          periods={Object.values(state.periods)}
          activePeriodId={state.activePeriodId}
          onSelectPeriod={(periodId) => {
            setState((prev) => ({ ...prev, activePeriodId: periodId }));
            const nextLabel = state.periods[periodId]?.label ?? periodId;
            showToast(`Đã chuyển sang ${nextLabel}`, 'info');
          }}
        />

        {/* Profile Modal */}
        <ProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          profile={state.profile}
          onSaveProfile={handleSaveProfile}
        />

        {/* Off-canvas Settings Drawer */}
        <CommunitySettingsDrawer
          isOpen={isSettingsDrawerOpen}
          onClose={() => {
            setIsSettingsDrawerOpen(false);
            setActiveTab('home');
          }}
          communityName={state.name}
          ledger={activePeriod}
          profile={state.profile}
          onSaveSettings={handleSaveSettings}
          onCollectAllRecorded={handleCollectAllRecorded}
          onRolloverPeriod={handleRolloverPeriod}
          onExportCsv={handleExportCsv}
          onCopySummaryReport={handleCopySummaryReport}
          onBackupJson={handleBackupJson}
          onRestoreJson={handleRestoreJson}
          onResetSampleData={handleResetSampleData}
          onOpenPlayground={
            import.meta.env.DEV
              ? () => {
                  setIsSettingsDrawerOpen(false);
                  setIsPlaygroundOpen(true);
                }
              : undefined
          }
        />

        {/* Development-only UI System Playground (lazy-loaded & excluded from prod) */}
        {import.meta.env.DEV && UISystemPlayground && isPlaygroundOpen && (
          <Suspense fallback={<LoadingOverlay message="Đang mở Playground..." />}>
            <UISystemPlayground
              isOpen={isPlaygroundOpen}
              onClose={() => setIsPlaygroundOpen(false)}
              onShowToast={(msg, type, title) => showToast(msg, type, title)}
            />
          </Suspense>
        )}

        {/* Confirmation Dialog */}
        <Dialog
          isOpen={confirmDialog.isOpen}
          onClose={() =>
            setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
          }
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
