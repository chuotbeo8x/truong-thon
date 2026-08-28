export interface VillageHeadProfile {
  name: string;
  role: string;
  room: string;
  phone: string;
  term?: string;
}

export interface Household {
  id: string;
  room: string;
  residentName: string;
  phone?: string;
  status: 'paid' | 'unpaid' | 'partial' | 'pending_water';
  waterRecorded: boolean;
  waterPrevious?: number;
  waterCurrent?: number;
  waterUsage?: number;
  amountDue: number;
  amountPaid: number;
  remainingAmount: number;
  note?: string;
  lastReminderDate?: string;
}

export interface CommunityContext {
  name: string;
  period: string; // e.g. "Tháng 08/2026"
  totalHouseholds: number;
  waterRecordedCount: number;
  waterNeededCount: number;
  paidHouseholdsCount: number;
  unpaidHouseholdsCount: number;
  totalCollected: number;
  totalRemaining: number;
}

export interface SharedTask {
  id: string;
  title: string;
  subtitle?: string;
  urgent: boolean;
  type: 'water' | 'fee' | 'maintenance' | 'announcement';
  actionLabel: string;
  countLabel?: string;
  amount?: number;
}
