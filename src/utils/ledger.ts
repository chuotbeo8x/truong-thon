import {
  ExpenseCategory,
  FeeConfig,
  Household,
  HouseholdBreakdown,
  HouseholdStatus,
  PeriodLedger,
  PeriodSummary,
  VillageHeadProfile,
} from '../types';
import { formatVND } from './format';

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  water_master: 'Nước tổng',
  electricity: 'Điện chung',
  sanitation: 'Rác & vệ sinh',
  maintenance: 'Sửa chữa',
  other: 'Chi khác',
};

export const HOUSEHOLD_STATUS_LABELS: Record<HouseholdStatus, string> = {
  paid: 'Đã nộp đủ',
  unpaid: 'Chưa nộp',
  partial: 'Nộp một phần',
  pending_water: 'Chưa ghi nước',
  exempt: 'Phòng trống',
};

/**
 * Pure calculation for a single household's billing breakdown.
 * Single Source of Truth: sum of items always equals amountDue.
 */
export function computeHouseholdBreakdown(
  h: Household,
  feeConfig: FeeConfig
): HouseholdBreakdown {
  const amountPaid = h.payments.reduce(
    (sum, p) => sum + (Number.isFinite(p.amount) ? p.amount : 0),
    0
  );

  if (!h.active) {
    return {
      waterUsage: 0,
      waterFee: 0,
      trashFee: 0,
      lightFee: 0,
      extraTotal: 0,
      amountDue: 0,
      amountPaid,
      remainingAmount: 0,
      overpaidAmount: Math.max(0, amountPaid),
      status: 'exempt',
    };
  }

  const waterUsage = h.waterRecorded
    ? Math.max(
        0,
        h.waterUsage ?? (h.waterCurrent ?? h.waterPrevious) - h.waterPrevious
      )
    : 0;
  const waterFee = h.waterRecorded ? waterUsage * feeConfig.waterPricePerM3 : 0;
  const trashFee = h.exemptFixedFees ? 0 : feeConfig.trashFee;
  const lightFee = h.exemptFixedFees ? 0 : feeConfig.lightFee;
  const extraTotal = (h.extraFees ?? []).reduce(
    (sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0),
    0
  );

  const amountDue = h.waterRecorded
    ? Math.max(0, waterFee + trashFee + lightFee + extraTotal)
    : 0;

  const remainingAmount = h.waterRecorded
    ? Math.max(0, amountDue - amountPaid)
    : 0;
  const overpaidAmount = h.waterRecorded
    ? Math.max(0, amountPaid - amountDue)
    : 0;

  let status: HouseholdStatus;
  if (!h.waterRecorded) {
    status = 'pending_water';
  } else if (remainingAmount === 0) {
    status = 'paid';
  } else if (amountPaid > 0) {
    status = 'partial';
  } else {
    status = 'unpaid';
  }

  return {
    waterUsage,
    waterFee,
    trashFee,
    lightFee,
    extraTotal,
    amountDue,
    amountPaid,
    remainingAmount,
    overpaidAmount,
    status,
  };
}

/**
 * Pure aggregation for an entire period ledger.
 * Eliminates drift between summary cards and household rows.
 */
export function computePeriodSummary(ledger: PeriodLedger): PeriodSummary {
  let totalHouseholds = 0;
  let inactiveHouseholdsCount = 0;
  let waterRecordedCount = 0;
  let waterNeededCount = 0;
  let paidHouseholdsCount = 0;
  let unpaidHouseholdsCount = 0;
  let partialHouseholdsCount = 0;
  let totalDue = 0;
  let totalCollected = 0;
  let totalRemaining = 0;
  let totalWaterUsage = 0;

  for (const h of ledger.households) {
    const breakdown = computeHouseholdBreakdown(h, ledger.feeConfig);
    totalCollected += breakdown.amountPaid;

    if (!h.active) {
      inactiveHouseholdsCount += 1;
      continue;
    }

    totalHouseholds += 1;
    if (h.waterRecorded) {
      waterRecordedCount += 1;
    } else {
      waterNeededCount += 1;
    }

    totalWaterUsage += breakdown.waterUsage;
    totalDue += breakdown.amountDue;
    totalRemaining += breakdown.remainingAmount;

    if (breakdown.status === 'paid') {
      paidHouseholdsCount += 1;
    } else if (breakdown.status === 'partial') {
      partialHouseholdsCount += 1;
      unpaidHouseholdsCount += 1;
    } else if (breakdown.status === 'unpaid') {
      unpaidHouseholdsCount += 1;
    }
  }

  const totalExpenses = ledger.expenses.reduce(
    (sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0),
    0
  );
  const closingBalance =
    ledger.openingBalance + totalCollected - totalExpenses;
  const totalActionCount = waterNeededCount + unpaidHouseholdsCount;

  return {
    totalHouseholds,
    inactiveHouseholdsCount,
    waterRecordedCount,
    waterNeededCount,
    paidHouseholdsCount,
    unpaidHouseholdsCount,
    partialHouseholdsCount,
    totalDue,
    totalCollected,
    totalRemaining,
    totalExpenses,
    closingBalance,
    totalWaterUsage,
    totalActionCount,
  };
}

/** Detects unusually high water usage compared to previous average or absolute threshold */
export function detectWaterAnomaly(
  usage: number,
  avgPrev?: number
): { isAnomaly: boolean; reason?: string } {
  if (usage >= 30) {
    return {
      isAnomaly: true,
      reason: `Mức dùng ${usage} m³ khá cao bất thường (>= 30 m³). Vui lòng kiểm tra lại mặt đồng hồ hoặc rò rỉ.`,
    };
  }
  if (avgPrev !== undefined && avgPrev >= 3 && usage >= avgPrev * 2.5) {
    const ratio = Math.round((usage / avgPrev) * 100);
    return {
      isAnomaly: true,
      reason: `Tăng đột biến (${usage} m³, bằng ${ratio}% so với kỳ trước ${avgPrev} m³). Hãy kiểm tra lại chỉ số vừa nhập.`,
    };
  }
  return { isAnomaly: false };
}

/** Parses YYYY-MM period id and returns the chronological next period */
export function getNextPeriodInfo(periodId: string): {
  id: string;
  label: string;
} {
  const match = /^(\d{4})-(\d{2})$/.exec(periodId);
  if (!match) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const mm = String(month).padStart(2, '0');
    return { id: `${year}-${mm}`, label: `Tháng ${mm}/${year}` };
  }

  let year = Number(match[1]);
  let month = Number(match[2]) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  const mm = String(month).padStart(2, '0');
  return { id: `${year}-${mm}`, label: `Tháng ${mm}/${year}` };
}

/** Closes the current period and derives the opening state for the next period */
export function rolloverPeriod(
  current: PeriodLedger,
  closedAt: string = new Date().toISOString()
): { closedPeriod: PeriodLedger; nextPeriod: PeriodLedger } {
  const summary = computePeriodSummary(current);
  const nextInfo = getNextPeriodInfo(current.id);

  const closedPeriod: PeriodLedger = {
    ...current,
    status: 'closed',
    closedAt,
  };

  const nextHouseholds: Household[] = current.households.map((h) => {
    const prevMeter = h.waterCurrent ?? h.waterPrevious;
    const prevUsage = h.waterRecorded
      ? h.waterUsage ?? Math.max(0, prevMeter - h.waterPrevious)
      : h.waterAveragePrev;

    return {
      ...h,
      waterPrevious: prevMeter,
      waterCurrent: h.active ? undefined : prevMeter,
      waterUsage: h.active ? undefined : 0,
      waterRecorded: !h.active,
      waterAveragePrev: prevUsage,
      extraFees: [],
      payments: [],
      lastReminderDate: undefined,
    };
  });

  const nextPeriod: PeriodLedger = {
    id: nextInfo.id,
    label: nextInfo.label,
    status: 'active',
    openingBalance: summary.closingBalance,
    feeConfig: { ...current.feeConfig },
    households: nextHouseholds,
    expenses: [],
  };

  return { closedPeriod, nextPeriod };
}

/** Generates a tailored Zalo reminder message for a household */
export function generateHouseholdReminderText(
  h: Household,
  ledger: PeriodLedger,
  communityName: string,
  profile: VillageHeadProfile
): string {
  const pronoun = profile.pronoun?.trim() || 'em';
  const breakdown = computeHouseholdBreakdown(h, ledger.feeConfig);

  if (!h.active) {
    return `Chào ${h.residentName} (Phòng ${h.room}), hiện phòng đang được ghi nhận trạng thái tạm trống trong ${ledger.label} tại ${communityName}.`;
  }

  if (!h.waterRecorded) {
    return `Chào ${h.residentName} (Phòng ${h.room}), hiện ${pronoun} (${profile.name}) đang chốt sổ nước ${ledger.label} cho ${communityName}. Nhờ ${h.residentName} kiểm tra giúp ${pronoun} chỉ số đồng hồ nước hiện tại (kỳ trước ${h.waterPrevious} m³) nhé ạ!`;
  }

  const lines: string[] = [];
  lines.push(
    `Chào ${h.residentName} (Phòng ${h.room}), ${pronoun} gửi thông báo tiền chung ${ledger.label} tại ${communityName}:`
  );
  lines.push(
    `- Tiền nước (${h.waterPrevious} → ${h.waterCurrent ?? h.waterPrevious}: ${breakdown.waterUsage} m³ × ${formatVND(ledger.feeConfig.waterPricePerM3)}): ${formatVND(breakdown.waterFee)}`
  );
  if (breakdown.trashFee > 0) {
    lines.push(`- Phí rác & vệ sinh: ${formatVND(breakdown.trashFee)}`);
  }
  if (breakdown.lightFee > 0) {
    lines.push(`- Đèn sân & cầu thang: ${formatVND(breakdown.lightFee)}`);
  }
  for (const extra of h.extraFees ?? []) {
    lines.push(`- ${extra.label}: ${formatVND(extra.amount)}`);
  }
  if (breakdown.amountPaid > 0) {
    lines.push(`- Đã nộp trước: -${formatVND(breakdown.amountPaid)}`);
  }
  lines.push(`👉 Còn cần nộp: ${formatVND(breakdown.remainingAmount)}`);

  if (profile.bank && breakdown.remainingAmount > 0) {
    lines.push('');
    lines.push(
      `Chuyển khoản: ${profile.bank.bankShortName} - ${profile.bank.accountNumber} (${profile.bank.accountName})`
    );
    lines.push(`Nội dung: P${h.room} ${ledger.id}`);
  } else {
    lines.push('');
    lines.push(
      `Nhờ ${h.residentName} gửi ${pronoun} qua SĐT ${profile.phone} hoặc đưa trực tiếp tại P.${profile.room} trước ngày ${ledger.feeConfig.dueDay} nhé ạ.`
    );
  }

  lines.push(`Cảm ơn ${h.residentName}! (${profile.name} - ${profile.role})`);
  return lines.join('\n');
}

/** Generates a full communal summary message to post in the community Zalo group */
export function generateZaloSummaryReport(
  ledger: PeriodLedger,
  communityName: string,
  profile: VillageHeadProfile
): string {
  const summary = computePeriodSummary(ledger);
  const sorted = [...ledger.households].sort((a, b) =>
    a.room.localeCompare(b.room, undefined, { numeric: true })
  );

  const lines: string[] = [];
  lines.push(`📊 BÁO CÁO THU CHI ${ledger.label.toUpperCase()} — ${communityName}`);
  lines.push(`1. Tổng quan hộ dân: ${summary.paidHouseholdsCount}/${summary.totalHouseholds} hộ đã nộp đủ`);
  lines.push(`2. Quỹ tiền chung:`);
  lines.push(`   - Tồn đầu kỳ: ${formatVND(ledger.openingBalance)}`);
  lines.push(`   - Đã thu trong kỳ: +${formatVND(summary.totalCollected)}`);
  lines.push(`   - Đã chi chung: -${formatVND(summary.totalExpenses)}`);
  lines.push(`   - Tồn quỹ hiện tại: ${formatVND(summary.closingBalance)}`);
  if (summary.totalRemaining > 0) {
    lines.push(`   - Còn phải thu: ${formatVND(summary.totalRemaining)} (${summary.unpaidHouseholdsCount} hộ)`);
  }

  if (ledger.expenses.length > 0) {
    lines.push('');
    lines.push('🧾 Chi tiết khoản chi:');
    for (const exp of ledger.expenses) {
      lines.push(`   • ${exp.title}: ${formatVND(exp.amount)}`);
    }
  }

  lines.push('');
  lines.push('🏠 Trạng thái từng phòng:');
  for (const h of sorted) {
    if (!h.active) continue;
    const b = computeHouseholdBreakdown(h, ledger.feeConfig);
    if (b.status === 'paid') {
      lines.push(`   ✅ P.${h.room} (${h.residentName}): Đã nộp đủ ${formatVND(b.amountDue)}`);
    } else if (b.status === 'partial') {
      lines.push(
        `   🟡 P.${h.room} (${h.residentName}): Đã nộp ${formatVND(b.amountPaid)}, còn thiếu ${formatVND(b.remainingAmount)}`
      );
    } else if (b.status === 'unpaid') {
      lines.push(`   ⏳ P.${h.room} (${h.residentName}): Chưa nộp ${formatVND(b.remainingAmount)}`);
    } else {
      lines.push(`   💧 P.${h.room} (${h.residentName}): Chưa ghi số nước`);
    }
  }

  lines.push('');
  lines.push(`Trưởng thôn: ${profile.name} (P.${profile.room} - ${profile.phone})`);
  return lines.join('\n');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Generates UTF-8 BOM CSV spreadsheet for the period ledger */
export function generateLedgerCSV(
  ledger: PeriodLedger,
  communityName: string
): string {
  const summary = computePeriodSummary(ledger);
  const sorted = [...ledger.households].sort((a, b) =>
    a.room.localeCompare(b.room, undefined, { numeric: true })
  );

  const header = [
    'Phòng',
    'Chủ hộ',
    'SĐT',
    'Trạng thái',
    'Số nước cũ',
    'Số nước mới',
    'Tiêu thụ (m3)',
    'Tiền nước',
    'Phí rác',
    'Điện chung',
    'Phụ thu / Giảm trừ',
    'Tổng phải nộp',
    'Đã nộp',
    'Còn thiếu',
    'Ghi chú',
  ];

  const rows: string[] = [
    [`Khu dân cư: ${communityName}`, `Kỳ thu: ${ledger.label}`]
      .map(escapeCsvCell)
      .join(','),
    header.map(escapeCsvCell).join(','),
  ];

  for (const h of sorted) {
    const b = computeHouseholdBreakdown(h, ledger.feeConfig);
    rows.push(
      [
        h.room,
        h.residentName,
        h.phone ?? '',
        HOUSEHOLD_STATUS_LABELS[b.status],
        h.waterPrevious,
        h.waterCurrent ?? '',
        h.waterRecorded ? b.waterUsage : '',
        b.waterFee,
        b.trashFee,
        b.lightFee,
        b.extraTotal,
        b.amountDue,
        b.amountPaid,
        b.remainingAmount,
        h.note ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  rows.push('');
  rows.push(
    ['TỒN ĐẦU KỲ', ledger.openingBalance].map(escapeCsvCell).join(',')
  );
  rows.push(['TỔNG ĐÃ THU', summary.totalCollected].map(escapeCsvCell).join(','));
  rows.push(['TỔNG ĐÃ CHI', summary.totalExpenses].map(escapeCsvCell).join(','));
  rows.push(
    ['TỒN CUỐI KỲ', summary.closingBalance].map(escapeCsvCell).join(',')
  );
  rows.push(['CÒN PHẢI THU', summary.totalRemaining].map(escapeCsvCell).join(','));

  if (ledger.expenses.length > 0) {
    rows.push('');
    rows.push(
      ['KHOẢN CHI CHUNG', 'Danh mục', 'Số tiền', 'Ngày chi', 'Ghi chú']
        .map(escapeCsvCell)
        .join(',')
    );
    for (const exp of ledger.expenses) {
      rows.push(
        [
          exp.title,
          EXPENSE_CATEGORY_LABELS[exp.category],
          exp.amount,
          exp.date,
          exp.note ?? '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return '\uFEFF' + rows.join('\r\n');
}
