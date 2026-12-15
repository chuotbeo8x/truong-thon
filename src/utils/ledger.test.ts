import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCommunityState } from '../data/mockData.ts';
import {
  formatRelativeDate,
  formatVND,
  getInitials,
  isValidVietnamesePhone,
} from './format.ts';
import {
  computeHouseholdBreakdown,
  computePeriodSummary,
  detectWaterAnomaly,
  generateHouseholdReminderText,
  generateLedgerCSV,
  generateZaloSummaryReport,
  getNextPeriodInfo,
  rolloverPeriod,
} from './ledger.ts';
import { buildVietQRUrl } from './vietqr.ts';
import { FeeConfig, Household } from '../types.ts';

const baseFees: FeeConfig = {
  waterPricePerM3: 12000,
  trashFee: 50000,
  lightFee: 30000,
  dueDay: 30,
};

describe('format utilities', () => {
  it('formats Vietnamese currency consistently', () => {
    assert.equal(formatVND(0), '0 đ');
    assert.equal(formatVND(130000), '130.000 đ');
    assert.equal(formatVND(4866000), '4.866.000 đ');
  });

  it('extracts initials cleanly from Vietnamese names', () => {
    assert.equal(getInitials('Bác Hùng'), 'BH');
    assert.equal(getInitials('  Nguyễn   Văn   An '), 'NA');
    assert.equal(getInitials('Hùng'), 'HÙ');
    assert.equal(getInitials('   '), 'TT');
  });

  it('validates Vietnamese mobile numbers', () => {
    assert.equal(isValidVietnamesePhone('0912 345 678'), true);
    assert.equal(isValidVietnamesePhone('+84912345678'), true);
    assert.equal(isValidVietnamesePhone('0388.112.233'), true);
    assert.equal(isValidVietnamesePhone('0123456789'), false);
    assert.equal(isValidVietnamesePhone('091234567'), false);
    assert.equal(isValidVietnamesePhone('abc'), false);
  });

  it('formats relative dates cleanly', () => {
    const now = new Date(2026, 7, 25, 12, 0, 0);
    assert.equal(formatRelativeDate(new Date(2026, 7, 25, 8, 0).toISOString(), now), 'Hôm nay');
    assert.equal(formatRelativeDate(new Date(2026, 7, 24, 18, 0).toISOString(), now), 'Hôm qua');
    assert.equal(formatRelativeDate(new Date(2026, 7, 22, 10, 0).toISOString(), now), '3 ngày trước');
  });
});

describe('vietqr builder', () => {
  it('generates valid VietQR compact2 url without diacritics', () => {
    const url = buildVietQRUrl(
      {
        bankBin: '970422',
        bankShortName: 'MBBank',
        accountNumber: '0912 888 999',
        accountName: 'NGUYỄN VĂN HÙNG',
      },
      224000,
      'Phòng 203 Tháng 08'
    );
    assert.ok(url.startsWith('https://img.vietqr.io/image/970422-0912888999-compact2.png?'));
    assert.ok(url.includes('amount=224000'));
    assert.ok(url.includes('addInfo=Phong+203+Thang+08'));
    assert.ok(url.includes('accountName=NGUYEN+VAN+HUNG'));
  });
});

describe('ledger calculations & Single Source of Truth', () => {
  it('computes breakdown for pending_water, unpaid, partial, paid, and inactive households', () => {
    const pendingH: Household = {
      id: 'h-1',
      room: '402',
      residentName: 'Em Hưng',
      active: true,
      waterRecorded: false,
      waterPrevious: 210,
      payments: [],
    };
    const pendingB = computeHouseholdBreakdown(pendingH, baseFees);
    assert.equal(pendingB.status, 'pending_water');
    assert.equal(pendingB.amountDue, 0);
    assert.equal(pendingB.remainingAmount, 0);

    const partialH: Household = {
      id: 'h-2',
      room: '305',
      residentName: 'Chị Lan',
      active: true,
      waterRecorded: true,
      waterPrevious: 89,
      waterCurrent: 98,
      waterUsage: 9,
      extraFees: [{ id: 'e1', label: 'Khóa cổng', amount: 32000 }],
      payments: [{ id: 'p1', amount: 100000, method: 'cash', paidAt: '2026-08-20T10:00:00Z' }],
    };
    const partialB = computeHouseholdBreakdown(partialH, baseFees);
    assert.equal(partialB.waterFee, 108000);
    assert.equal(partialB.amountDue, 220000);
    assert.equal(partialB.amountPaid, 100000);
    assert.equal(partialB.remainingAmount, 120000);
    assert.equal(partialB.status, 'partial');

    const emptyH: Household = {
      ...partialH,
      id: 'h-3',
      active: false,
      payments: [],
    };
    const emptyB = computeHouseholdBreakdown(emptyH, baseFees);
    assert.equal(emptyB.status, 'exempt');
    assert.equal(emptyB.amountDue, 0);
  });

  it('maintains exact balance consistency across mock periods', () => {
    const state = createInitialCommunityState();
    const julySummary = computePeriodSummary(state.periods['2026-07']);
    const augLedger = state.periods['2026-08'];
    const augSummary = computePeriodSummary(augLedger);

    assert.equal(julySummary.waterNeededCount, 0);
    assert.equal(julySummary.unpaidHouseholdsCount, 0);
    assert.equal(julySummary.closingBalance, augLedger.openingBalance);

    assert.equal(augSummary.totalHouseholds, 12);
    assert.equal(augSummary.inactiveHouseholdsCount, 1);
    assert.equal(augSummary.waterNeededCount, 3);
    assert.equal(augSummary.waterRecordedCount, 9);
    assert.equal(augSummary.paidHouseholdsCount, 6);
    assert.equal(augSummary.unpaidHouseholdsCount, 3);
    assert.equal(augSummary.partialHouseholdsCount, 1);
    assert.equal(augSummary.totalCollected, 1300000);
    assert.equal(augSummary.totalRemaining, 386000);
    assert.equal(augSummary.totalExpenses, 1070000);
    assert.equal(augSummary.closingBalance, 1480000);
  });

  it('detects water usage anomalies accurately', () => {
    assert.equal(detectWaterAnomaly(10, 8).isAnomaly, false);
    assert.equal(detectWaterAnomaly(32, 10).isAnomaly, true);
    assert.equal(detectWaterAnomaly(15, 5).isAnomaly, true);
  });

  it('rolls over period chronologically including December -> January', () => {
    assert.deepEqual(getNextPeriodInfo('2026-08'), {
      id: '2026-09',
      label: 'Tháng 09/2026',
    });
    assert.deepEqual(getNextPeriodInfo('2026-12'), {
      id: '2027-01',
      label: 'Tháng 01/2027',
    });

    const state = createInitialCommunityState();
    const aug = state.periods['2026-08'];
    const augSummary = computePeriodSummary(aug);
    const { closedPeriod, nextPeriod } = rolloverPeriod(aug, '2026-09-01T00:00:00Z');

    assert.equal(closedPeriod.status, 'closed');
    assert.equal(nextPeriod.id, '2026-09');
    assert.equal(nextPeriod.label, 'Tháng 09/2026');
    assert.equal(nextPeriod.openingBalance, augSummary.closingBalance);
    assert.equal(nextPeriod.expenses.length, 0);

    const p203 = nextPeriod.households.find((h) => h.room === '203');
    assert.ok(p203);
    assert.equal(p203.waterPrevious, 154);
    assert.equal(p203.waterRecorded, false);
    assert.equal(p203.payments.length, 0);

    const p302 = nextPeriod.households.find((h) => h.room === '302');
    assert.ok(p302);
    assert.equal(p302.active, false);
    assert.equal(p302.waterRecorded, true);
  });

  it('generates reminder text, Zalo report, and UTF-8 BOM CSV accurately', () => {
    const state = createInitialCommunityState();
    const aug = state.periods['2026-08'];
    const p203 = aug.households.find((h) => h.room === '203')!;
    const p402 = aug.households.find((h) => h.room === '402')!;

    const msg203 = generateHouseholdReminderText(p203, aug, state.name, state.profile);
    assert.ok(msg203.includes('Tháng 08/2026'));
    assert.ok(msg203.includes('224.000 đ'));
    assert.ok(msg203.includes('MBBank'));

    const msg402 = generateHouseholdReminderText(p402, aug, state.name, state.profile);
    assert.ok(msg402.includes('chỉ số đồng hồ nước'));
    assert.ok(!msg402.includes('0 đ'));

    const report = generateZaloSummaryReport(aug, state.name, state.profile);
    assert.ok(report.includes('BÁO CÁO THU CHI THÁNG 08/2026'));
    assert.ok(report.includes('1.480.000 đ'));

    const csv = generateLedgerCSV(aug, state.name);
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('203,Anh Nam'));
    assert.ok(csv.includes('TỒN CUỐI KỲ,1480000'));
  });
});
