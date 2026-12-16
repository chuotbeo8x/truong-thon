import { addDays, computeMeterBill, rotationFor, sortByHouseNumber, weekdayOf, type MeterCharge, type Role } from '@/core';

import type {
  Ack,
  Collection,
  DutyRoster,
  Expense,
  FamilyEvent,
  Helper,
  HouseholdNotice,
  HouseholdRow,
  LeadershipOffer,
  MeterTemplate,
  Notice,
  Payment,
  Poll,
  PollVote,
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
  /** Set when the leader took this person off the group as a helper; the group is then closed to them. */
  removedMeAt?: string;
  /** Name shown as leader once the leader role has been handed over. */
  leaderName: string;
  leadershipOffer: LeadershipOffer | null;
  householdNotice: HouseholdNotice | null;
  /** Helper invite links not used yet. */
  helperInvites: { token: string; expiresAt: string }[];
  meterTemplates: MeterTemplate[];
  households: HouseholdRow[];
  collections: (Collection & { payments: DemoPayment[]; exemptIds: string[] })[];
  expenses: Expense[];
  notices: (Notice & { acks: Ack[] })[];
  helpers: Helper[];
  polls: DemoPoll[];
  rosters: DutyRoster[];
  familyEvents: FamilyEvent[];
}

export type DemoPoll = Poll & { votes: PollVote[] };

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

export const DEMO_VERSION = 8;

/** The person trying the sample: the sample group's leader. */
export const DEMO_ME = 'Anh Tùng';
/** The sample group's helper. */
const HELPER_NAME = 'Chị Hoa (nhà số 7)';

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
    recordedBy: index % 2 === 0 ? DEMO_ME : HELPER_NAME,
    recordedAt: at(-10 + Math.floor(index / 2), 19, 5 + index * 3),
    edits:
      index === 2 ? [{ at: at(-8, 19, 12), by: HELPER_NAME, fromAmount: 100_000, toAmount: 200_000 }] : [],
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
    recordedBy: DEMO_ME,
    recordedAt: at(-30 + index, 20, 15),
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
  const shared = sampleShared(households, day, at);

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
        householdNotice: { at: at(-30, 20), byName: DEMO_ME },
        helperInvites: [],
        meterTemplates: [water.template],
        households,
        helpers: [{ id: 'u2', name: HELPER_NAME }],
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
          ...shared.expenses,
        ],
        polls: shared.polls,
        rosters: shared.rosters,
        familyEvents: shared.familyEvents,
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
      removedSample(at(-3, 21)),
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
  const rows = households.map((h, index) => {
    const [last, current] = WATER_USE[index % WATER_USE.length]!;
    const start = 120 + index * 37;
    return { h, start, mid: start + last, end: start + last + current };
  });
  const template: MeterTemplate = {
    id: 't1',
    name: 'Tiền nước',
    unit: 'khối',
    charges: WATER_CHARGES,
    initialReadings: Object.fromEntries(rows.map(({ h, start }) => [h.id, start])),
    createdAt: at(-40, 9),
  };
  const monthName = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return `Tiền nước tháng ${d.getMonth() + 1}/${d.getFullYear()}`;
  };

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
        recordedBy: index % 3 === 0 ? HELPER_NAME : DEMO_ME,
        recordedAt: at(offset + Math.floor(index / 5), 18, 30 + (index % 5) * 6),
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

/** A poll still open, one closed, a hallway roster and a few entries in the book of hiếu hỉ. */
function sampleShared(
  households: HouseholdRow[],
  day: (offset: number) => string,
  at: (offset: number, hour: number, minute?: number) => string,
): Pick<DemoGroup, 'polls' | 'rosters' | 'familyEvents'> & { expenses: Expense[] } {
  const house = (id: string) => households.find((h) => h.id === id)!;
  const vote = (householdId: string, option: number, offset: number, inPerson = false): PollVote => ({
    householdId,
    houseNo: house(householdId).houseNo,
    option,
    at: at(offset, 20, Number(householdId.slice(1)) * 2),
    inPerson,
  });

  const camera: DemoPoll = {
    id: 'q1',
    question: 'Lắp camera ở cổng khu tập thể, mỗi nhà góp 150.000 đồng?',
    note: 'Camera ghi hình cổng chính và chỗ để xe. Tổ đã hỏi giá, khoảng 3,5 triệu đồng cả công lắp.',
    options: ['Đồng ý', 'Không đồng ý'],
    closesOn: day(7),
    closedAt: null,
    showResults: false,
    createdAt: at(-2, 19, 0),
    votes: [
      ...['h1', 'h2', 'h3', 'h8', 'h9', 'h12', 'h15', 'h20'].map((id) => vote(id, 0, -2)),
      ...['h4', 'h11', 'h19'].map((id) => vote(id, 1, -1)),
      vote('h6', 0, -1, true),
    ],
  };
  const rubbish: DemoPoll = {
    id: 'q2',
    question: 'Xe rác buổi tối nên đến lúc mấy giờ?',
    note: '',
    options: ['18:00', '19:00', '20:00'],
    closesOn: day(-5),
    closedAt: null,
    showResults: true,
    createdAt: at(-14, 8, 30),
    votes: households.slice(0, 18).map((h, index) => vote(h.id, index % 5 === 0 ? 0 : index % 3 === 0 ? 2 : 1, -12)),
  };

  // Sunday turns, two houses each, starting three Sundays ago. House 18 (Lương Văn Tuấn) is left out.
  const threeWeeksAgo = day(-21);
  const startOn = addDays(threeWeeksAgo, -weekdayOf(threeWeeksAgo));
  const skipIds = ['h19'];
  const order = sortByHouseNumber(households.filter((h) => !skipIds.includes(h.id))).map((h) => h.id);
  const hallway: DutyRoster = {
    id: 'r1',
    name: 'Trực vệ sinh hành lang',
    startOn,
    everyWeeks: 1,
    housesPerTurn: 2,
    skipIds,
    changes: [{ on: addDays(startOn, 35), householdIds: ['h13', 'h14'] }],
    done: [0, 1, 2].map((index) => ({ on: addDays(startOn, index * 7), householdIds: rotationFor(order, index, 2) })),
    createdAt: at(-22, 9, 0),
  };

  const expenses: Expense[] = [
    { id: 'e4', amount: 500_000, note: 'Mừng nhà số 9', spentOn: day(-15), photos: [] },
    { id: 'e5', amount: 500_000, note: 'Viếng nhà số 16', spentOn: day(-40), photos: [] },
  ];
  const familyEvents: FamilyEvent[] = [
    {
      id: 'f1',
      kind: 'celebration',
      householdId: 'h10',
      houseNo: '9',
      happenedOn: day(-15),
      note: 'Đám cưới con trai',
      amount: 500_000,
      expenseId: 'e4',
      createdAt: at(-15, 21, 0),
    },
    {
      id: 'f2',
      kind: 'mourning',
      householdId: 'h17',
      houseNo: '16',
      happenedOn: day(-40),
      note: 'Viếng cụ bà',
      amount: 500_000,
      expenseId: 'e5',
      createdAt: at(-40, 18, 0),
    },
    {
      id: 'f3',
      kind: 'celebration',
      householdId: 'h5',
      houseNo: '4',
      happenedOn: day(-60),
      note: 'Mừng thọ cụ ông 80 tuổi',
      amount: 300_000,
      expenseId: null,
      createdAt: at(-60, 10, 0),
    },
  ];

  return { polls: [camera, rubbish], rosters: [hallway], familyEvents, expenses };
}

/**
 * A group the person once helped in and was taken off, so the sample can show what they see
 * when they open it again. Not in "Tổ của tôi".
 */
export const REMOVED_SAMPLE_ID = 'g9';

function removedSample(removedAt: string): DemoGroup {
  return {
    id: REMOVED_SAMPLE_ID,
    slug: 'tdp5',
    name: 'Tổ dân phố số 5',
    area: '',
    code: 'TDP5',
    bankBin: '',
    accountNo: '',
    accountName: '',
    role: 'helper',
    removedMeAt: removedAt,
    deletedAt: null,
    leaderName: 'Chú Bình',
    leadershipOffer: null,
    householdNotice: null,
    helperInvites: [],
    meterTemplates: [],
    households: [],
    collections: [],
    expenses: [],
    notices: [],
    helpers: [],
    polls: [],
    rosters: [],
    familyEvents: [],
  };
}
