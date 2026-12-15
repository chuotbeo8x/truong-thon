export type PaymentMethod = 'cash' | 'transfer';

export type HouseholdStatus =
  | 'paid'
  | 'unpaid'
  | 'partial'
  | 'pending_water'
  | 'exempt';

export interface BankInfo {
  bankBin: string;
  bankShortName: string;
  accountNumber: string;
  accountName: string;
}

export interface VillageHeadProfile {
  name: string;
  pronoun?: string;
  role: string;
  room: string;
  phone: string;
  term?: string;
  bank?: BankInfo;
}

export interface FeeConfig {
  waterPricePerM3: number;
  trashFee: number;
  lightFee: number;
  dueDay: number;
}

export interface PaymentRecord {
  id: string;
  amount: number;
  method: PaymentMethod;
  paidAt: string;
  note?: string;
}

export interface ExtraFeeItem {
  id: string;
  label: string;
  amount: number;
}

export interface Household {
  id: string;
  room: string;
  residentName: string;
  phone?: string;
  active: boolean;
  exemptFixedFees?: boolean;
  waterRecorded: boolean;
  waterPrevious: number;
  waterCurrent?: number;
  waterUsage?: number;
  waterAveragePrev?: number;
  extraFees?: ExtraFeeItem[];
  payments: PaymentRecord[];
  note?: string;
  lastReminderDate?: string;
}

export type ExpenseCategory =
  | 'water_master'
  | 'electricity'
  | 'sanitation'
  | 'maintenance'
  | 'other';

export interface ExpenseItem {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  note?: string;
}

export interface PeriodLedger {
  id: string;
  label: string;
  status: 'active' | 'closed';
  openingBalance: number;
  feeConfig: FeeConfig;
  households: Household[];
  expenses: ExpenseItem[];
  closedAt?: string;
}

export interface CommunityState {
  version: number;
  name: string;
  profile: VillageHeadProfile;
  activePeriodId: string;
  periods: Record<string, PeriodLedger>;
}

export interface HouseholdBreakdown {
  waterUsage: number;
  waterFee: number;
  trashFee: number;
  lightFee: number;
  extraTotal: number;
  amountDue: number;
  amountPaid: number;
  remainingAmount: number;
  overpaidAmount: number;
  status: HouseholdStatus;
}

export interface PeriodSummary {
  totalHouseholds: number;
  inactiveHouseholdsCount: number;
  waterRecordedCount: number;
  waterNeededCount: number;
  paidHouseholdsCount: number;
  unpaidHouseholdsCount: number;
  partialHouseholdsCount: number;
  totalDue: number;
  totalCollected: number;
  totalRemaining: number;
  totalExpenses: number;
  closingBalance: number;
  totalWaterUsage: number;
  totalActionCount: number;
}
