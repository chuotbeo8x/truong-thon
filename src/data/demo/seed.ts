import { computeMeterBill, type MeterCharge, type Role } from '@/core';

import type {
  Ack,
  Collection,
  Expense,
  Helper,
  HouseholdRow,
  LeadershipOffer,
  MeterTemplate,
  Notice,
  Payment,
} from '../types';
import { SAMPLE_RECEIPT } from './sample-receipt';

/**
 * Sample data for trying the app before the group's server is installed.
 * Every name and phone number here is made up. The fund account is all zeros on purpose,
 * so nobody can send money to it by scanning the sample QR code.
 */
export interface DemoGroup {
  id: string;
  slug: string;
  name: string;
  area: string;
  code: string;
  bankBin: string;
  accountNo: string;
  accountName: string;
  role: Role;
  /** Set when the leader deletes the group; it can be brought back for 30 days. */
  deletedAt: string | null;
  /** Name shown as leader once the leader role has been handed over. */
  leaderName: string;
  leadershipOffer: LeadershipOffer | null;
  /** Helper invite links not used yet. */
  helperInvites: { token: string; expiresAt: string }[];
  meterTemplates: MeterTemplate[];
  households: HouseholdRow[];
  collections: (Collection & { payments: DemoPayment[]; exemptIds: string[] })[];
  expenses: Expense[];
  notices: (Notice & { acks: Ack[] })[];
  helpers: Helper[];
}

/** A payment plus the id the phone made for it, so an offline retry is saved once. */
export type DemoPayment = Payment & { clientId?: string };

export interface DemoState {
  version: number;
  signedIn: boolean;
  groups: DemoGroup[];
  /** Households that agreed to the consent text on the public page. */
  consented: string[];
  /** Wrong 4-digit tries per household, for the 10-minute lock. */
  failedTries: Record<string, string[]>;
  nextId: number;
}

export const DEMO_VERSION = 5;

/** The person trying the sample: the sample group's leader. */
export const DEMO_ME = 'Anh Tùng';

const SAMPLE_HOUSEHOLDS: [string, string, string | null][] = [
  ['1', 'Nguyễn Văn Bình', '0912000101'],
  ['2', 'Trần Thị Hạnh', '0912000102'],
  ['3', 'Lê Văn Cường', '0912000103'],
  ['3A', 'Phạm Thị Dung', '0912000104'],
  ['4', 'Hoàng Văn Em', '0912000105'],
  ['5', 'Vũ Thị Phương', null],
  ['6', 'Đặng Văn Giang', '0912000107'],
  ['7', 'Bùi Thị Hoa', '0912000108'],
  ['8', 'Đỗ Văn Hùng', '0912000109'],
  ['9', 'Ngô Thị Lan', '0912000110'],
  ['10', 'Dương Văn Long', '0912000111'],
  ['11', 'Lý Thị Mai', '0912000112'],
  ['12', 'Phan Văn Nam', '0912000113'],
  ['14', 'Trịnh Thị Oanh', '0912000114'],
  ['15', 'Đinh Văn Phúc', '0912000115'],
  ['15B', 'Mai Thị Quyên', '0912000116'],
  ['16', 'Tô Văn Sơn', '0912000117'],
  ['17', 'Cao Thị Thu', null],
  ['18', 'Lương Văn Tuấn', '0912000119'],
  ['19', 'Hồ Thị Uyên', '0912000120'],
  ['20', 'Chu Văn Việt', '0912000121'],
  ['21', 'Kiều Thị Xuân', '0912000122'],
  ['22', 'Tạ Văn Yên', '0912000123'],
  ['24', 'Quách Thị Yến', '0912000124'],
];

export function createSeed(now: Date = new Date()): DemoState {
  const day = (offset: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const at = (offset: number, hour: number, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  const households: HouseholdRow[] = SAMPLE_HOUSEHOLDS.map(([houseNo, name, phone], index) => ({
    id: `h${index + 1}`,
    houseNo,
    name,
    phone,
    proxyPhone: null,
    note: '',
  }));

  const paidTet = ['h1', 'h2', 'h3', 'h5', 'h6', 'h8', 'h9', 'h11', 'h12', 'h13', 'h15', 'h16', 'h19', 'h21'];
  const tetPayments: Payment[] = paidTet.map((householdId, index) => ({
    id: `p${index + 1}`,
    householdId,
    houseNo: households.find((h) => h.id === householdId)!.houseNo,
    amount: 200_000,
    method: index % 3 === 0 ? 'transfer' : 'cash',
    paidOn: day(-10 + Math.floor(index / 2)),
    edits:
      index === 2 ? [{ at: at(-8, 19, 12), by: 'Chị Hoa (nhà số 7)', fromAmount: 100_000, toAmount: 200_000 }] : [],
  }));

  const floodGifts: [string, number][] = [
    ['h2', 500_000],
    ['h4', 200_000],
    ['h7', 300_000],
    ['h10', 100_000],
    ['h14', 1_000_000],
    ['h18', 200_000],
    ['h20', 500_000],
    ['h23', 150_000],
  ];
  const floodPayments: Payment[] = floodGifts.map(([householdId, amount], index) => ({
    id: `p${100 + index}`,
    householdId,
    houseNo: households.find((h) => h.id === householdId)!.houseNo,
    amount,
    method: index % 2 === 0 ? 'transfer' : 'cash',
    paidOn: day(-30 + index),
    edits: [],
  }));

  const acked = [
    'h1',
    'h2',
    'h3',
    'h4',
    'h6',
    'h7',
    'h9',
    'h10',
    'h11',
    'h13',
    'h14',
    'h15',
    'h16',
    'h19',
    'h20',
    'h22',
  ];

  const water = sampleWater(households, now, day, at);

  return {
    version: DEMO_VERSION,
    signedIn: false,
    consented: acked,
    failedTries: {},
    nextId: 1000,
    groups: [
      {
        id: 'g1',
        slug: 'tnxk',
        name: 'Tập thể Thanh Niên Xung Kích',
        area: 'Tổ 22, phường mẫu',
        code: 'TNXK',
        bankBin: '970436',
        accountNo: '0000000000',
        accountName: 'QUY TO TNXK',
        role: 'leader',
        deletedAt: null,
        leaderName: DEMO_ME,
        leadershipOffer: null,
        helperInvites: [],
        meterTemplates: [water.template],
        households,
        helpers: [{ id: 'u2', name: 'Chị Hoa (nhà số 7)' }],
        collections: [
          {
            id: 'c1',
            name: 'Quỹ Tết 2027',
            kind: 'fixed',
            fixedAmount: 200_000,
            dueOn: day(30),
            showAmounts: false,
            lockedAt: null,
            createdAt: at(-12, 9),
            payments: tetPayments,
            exemptIds: ['h18'],
            meter: null,
          },
          {
            id: 'c2',
            name: 'Ủng hộ bà con vùng lũ',
            kind: 'voluntary',
            fixedAmount: null,
            dueOn: null,
            showAmounts: true,
            lockedAt: at(-20, 20),
            createdAt: at(-32, 8),
            payments: floodPayments,
            exemptIds: [],
            meter: null,
          },
          ...water.collections,
        ],
        expenses: [
          {
            id: 'e1',
            amount: 2_950_000,
            note: 'Chuyển tiền ủng hộ vùng lũ qua Mặt trận phường',
            spentOn: day(-19),
            photos: [],
          },
          {
            id: 'e2',
            amount: 450_000,
            note: 'Mua bóng đèn hành lang tầng 2 và tầng 3',
            spentOn: day(-6),
            photos: [SAMPLE_RECEIPT],
          },
          { id: 'e3', amount: 60_000, note: 'In thông báo họp tổ', spentOn: day(-2), photos: [] },
        ],
        notices: [
          {
            id: 'n1',
            title: 'Họp tổ cuối năm',
            body: 'Mời đại diện mỗi nhà đến dự họp tổ. Nội dung: tổng kết quỹ năm nay, bàn việc trang trí Tết và lịch trực vệ sinh.',
            meetingAt: at(8, 19, 30),
            needsAck: true,
            createdAt: at(-3, 20, 15),
            editCount: 1,
            editedAt: at(-2, 7, 40),
            acks: acked.map((householdId, index) => ({
              householdId,
              at: at(-3 + Math.floor(index / 6), 20 + (index % 3), (index * 7) % 60),
              inPerson: index === 5 || index === 11,
            })),
          },
          {
            id: 'n2',
            title: 'Tổng vệ sinh khu tập thể sáng Chủ nhật',
            body: 'Mỗi nhà cử một người, mang theo chổi và bao tay. Tổ chuẩn bị bao rác và nước uống.',
            meetingAt: at(3, 7, 0),
            needsAck: true,
            createdAt: at(-1, 18, 0),
            editCount: 0,
            editedAt: null,
            acks: ['h1', 'h3', 'h8', 'h12', 'h15'].map((householdId, index) => ({
              householdId,
              at: at(-1, 19, index * 9),
              inPerson: false,
            })),
          },
          {
            id: 'n3',
            title: 'Bắt đầu thu quỹ Tết 2027',
            body: 'Mỗi nhà góp 200.000 đồng. Nộp tiền mặt cho tổ trưởng hoặc chuyển khoản theo mã QR trên trang này.',
            meetingAt: null,
            needsAck: false,
            createdAt: at(-12, 9, 5),
            editCount: 0,
            editedAt: null,
            acks: [],
          },
        ],
      },
    ],
  };
}

const WATER_CHARGES: MeterCharge[] = [
  { name: 'Điện bơm', amount: 1_000, basis: 'perUnit', fee: false },
  { name: 'Điện cầu thang', amount: 5_000, basis: 'perHouse', fee: false },
  { name: 'Công người thu', amount: 1_000, basis: 'perUnit', fee: true },
];

/** Water used per house last month and this month, in cubic metres. Made up. */
const WATER_USE: [number, number][] = [
  [9, 10],
  [14, 12],
  [6, 7],
  [3, 3],
  [11, 13],
  [17, 16],
  [8, 9],
  [5, 4],
  [12, 11],
  [7, 8],
  [10, 9],
  [4, 6],
  [13, 15],
  [9, 8],
  [6, 6],
  [2, 1],
  [11, 10],
  [8, 9],
  [15, 14],
  [7, 7],
  [10, 12],
  [5, 5],
  [12, 13],
  [3, 4],
];

/** A water template with last month (all paid, locked) and this month (read, a few paid). */
function sampleWater(
  households: HouseholdRow[],
  now: Date,
  day: (offset: number) => string,
  at: (offset: number, hour: number, minute?: number) => string,
): { template: MeterTemplate; collections: DemoGroup['collections'] } {
  const template: MeterTemplate = {
    id: 't1',
    name: 'Tiền nước',
    unit: 'khối',
    charges: WATER_CHARGES,
    createdAt: at(-40, 9),
  };
  const monthName = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return `Tiền nước tháng ${d.getMonth() + 1}/${d.getFullYear()}`;
  };
  const rows = households.map((h, index) => {
    const [last, current] = WATER_USE[index % WATER_USE.length]!;
    const start = 120 + index * 37;
    return { h, start, mid: start + last, end: start + last + current };
  });

  const lastReadings = rows.map(({ h, start, mid }) => ({
    householdId: h.id,
    houseNo: h.houseNo,
    prev: start,
    curr: mid,
  }));
  const thisReadings = rows.map(({ h, mid, end }) => ({ householdId: h.id, houseNo: h.houseNo, prev: mid, curr: end }));
  const units = (list: typeof lastReadings) => list.reduce((sum, r) => sum + (r.curr - r.prev), 0);
  const setup = (list: typeof lastReadings, waterPerUnit: number, pumpPerUnit: number) => ({
    templateId: template.id,
    unit: template.unit,
    charges: WATER_CHARGES,
    billAmount: Math.round(units(list) * waterPerUnit),
    otherBills: Math.round(units(list) * pumpPerUnit) + households.length * 5_000,
    readings: list,
  });
  const lastSetup = setup(lastReadings, 9_791.4, 968.2);
  const thisSetup = setup(thisReadings, 9_806.7, 951.3);

  const paymentsFor = (s: typeof lastSetup, prefix: string, paidIds: string[], offset: number): Payment[] => {
    const bill = computeMeterBill(s);
    return bill.dues
      .filter((d) => d.householdId && paidIds.includes(d.householdId))
      .map((d, index) => ({
        id: `${prefix}${index + 1}`,
        householdId: d.householdId,
        houseNo: d.houseNo,
        amount: d.total,
        method: index % 4 === 0 ? 'transfer' : 'cash',
        paidOn: day(offset + Math.floor(index / 5)),
        edits: [],
      }));
  };

  const lastPaid = households.map((h) => h.id).filter((id) => id !== 'h17');
  const thisPaid = ['h1', 'h3', 'h4', 'h8', 'h12', 'h20'];
  return {
    template,
    collections: [
      {
        id: 'cw1',
        name: monthName(-1),
        kind: 'meter',
        fixedAmount: null,
        dueOn: day(-20),
        showAmounts: true,
        lockedAt: at(-18, 21),
        createdAt: at(-33, 8),
        payments: paymentsFor(lastSetup, 'pw', lastPaid, -30),
        exemptIds: [],
        meter: lastSetup,
      },
      {
        id: 'cw2',
        name: monthName(0),
        kind: 'meter',
        fixedAmount: null,
        dueOn: day(8),
        showAmounts: true,
        lockedAt: null,
        createdAt: at(-2, 8),
        payments: paymentsFor(thisSetup, 'pv', thisPaid, -1),
        exemptIds: [],
        meter: thisSetup,
      },
    ],
  };
}
