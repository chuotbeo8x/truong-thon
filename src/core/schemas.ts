import { z } from 'zod';

import { findBank } from './banks';
import { LIMITS } from './limits';
import { normalizePhone } from './phone';

/** Messages are keys in locales/<lang>/errors.json, never sentences. */
const required = 'validation.required';
const tooLong = 'validation.tooLong';

const optionalPhone = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!value) return null;
    const phone = normalizePhone(value);
    if (!phone) ctx.addIssue({ code: 'custom', message: 'validation.invalidPhone' });
    return phone;
  });

const amount = z
  .number({ message: 'validation.amountRange' })
  .int('validation.amountRange')
  .min(LIMITS.amountMin, 'validation.amountRange')
  .max(LIMITS.amountMax, 'validation.amountRange');

export const groupSchema = z.object({
  name: z.string().trim().min(1, required).max(LIMITS.groupNameMax, tooLong),
  area: z.string().trim().max(LIMITS.groupNameMax, tooLong).default(''),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(new RegExp(`^[A-Z0-9]{${LIMITS.groupCodeMin},${LIMITS.groupCodeMax}}$`), 'validation.groupCode'),
});

/** The name a helper goes by inside the group. */
export const memberNameSchema = z.object({
  displayName: z.string().trim().min(1, required).max(LIMITS.nameMax, tooLong),
});

export const fundAccountSchema = z.object({
  bankBin: z.string().refine((bin) => findBank(bin) !== undefined, 'validation.bank'),
  accountNo: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z]{4,19}$/, 'validation.accountNo'),
  accountName: z.string().trim().min(1, required).max(LIMITS.nameMax, tooLong),
});

export const householdSchema = z.object({
  houseNo: z.string().trim().min(1, required).max(LIMITS.houseNoMax, tooLong),
  name: z.string().trim().max(LIMITS.nameMax, tooLong).default(''),
  phone: optionalPhone,
  proxyPhone: optionalPhone,
  note: z.string().trim().max(LIMITS.householdNoteMax, tooLong).default(''),
});

export const collectionSchema = z
  .object({
    name: z.string().trim().min(1, required).max(LIMITS.collectionNameMax, tooLong),
    kind: z.enum(['fixed', 'voluntary']),
    fixedAmount: amount.nullable(),
    dueOn: z.iso.date({ message: 'validation.date' }).nullable(),
    showAmounts: z.boolean().default(false),
  })
  .refine((c) => c.kind === 'voluntary' || c.fixedAmount !== null, {
    message: 'validation.amountRange',
    path: ['fixedAmount'],
  });

export const paymentSchema = z.object({
  amount,
  method: z.enum(['cash', 'transfer']),
  paidOn: z.iso.date({ message: 'validation.date' }),
});

export const expenseSchema = z.object({
  amount,
  note: z.string().trim().min(1, required).max(LIMITS.expenseNoteMax, tooLong),
  spentOn: z.iso.date({ message: 'validation.date' }),
});

const chargeAmount = z
  .number({ message: 'validation.chargeAmount' })
  .int('validation.chargeAmount')
  .min(1, 'validation.chargeAmount')
  .max(LIMITS.amountMax, 'validation.chargeAmount');

/** A saved way of counting, such as "Tiền nước": its name, unit and extra lines. */
export const meterTemplateSchema = z.object({
  // Room is left for " tháng 12/2026" in each month's name.
  name: z
    .string()
    .trim()
    .min(1, required)
    .max(LIMITS.collectionNameMax - 20, tooLong),
  unit: z.string().trim().min(1, required).max(LIMITS.meterUnitMax, tooLong),
  charges: z
    .array(
      z.object({
        name: z.string().trim().min(1, required).max(LIMITS.nameMax, tooLong),
        amount: chargeAmount,
        basis: z.enum(['perUnit', 'perHouse']),
        fee: z.boolean(),
      }),
    )
    .max(LIMITS.meterChargesPerTemplate, 'validation.tooManyCharges'),
});

const reading = z
  .number({ message: 'validation.reading' })
  .int('validation.reading')
  .min(0, 'validation.reading')
  .max(LIMITS.meterReadingMax, 'validation.reading')
  .nullable();

/** One month's bills and readings. A house left without a new reading owes nothing yet. */
export const meterReadingsSchema = z.object({
  billAmount: amount.nullable(),
  otherBills: z
    .number({ message: 'validation.amountRange' })
    .int('validation.amountRange')
    .min(0, 'validation.amountRange')
    .max(LIMITS.amountMax, 'validation.amountRange')
    .nullable(),
  readings: z.array(
    z
      .object({ householdId: z.string(), houseNo: z.string(), prev: reading, curr: reading })
      .refine((r) => r.prev === null || r.curr === null || r.curr >= r.prev, {
        message: 'validation.readingBelowPrev',
        path: ['curr'],
      })
      .refine((r) => r.curr === null || r.prev !== null, { message: 'validation.prevMissing', path: ['prev'] }),
  ),
});

export const noticeSchema = z.object({
  title: z.string().trim().min(1, required).max(LIMITS.noticeTitleMax, tooLong),
  body: z.string().trim().max(LIMITS.noticeBodyMax, tooLong).default(''),
  meetingAt: z.iso.datetime({ offset: true, message: 'validation.dateTime' }).nullable(),
  needsAck: z.boolean(),
});

export type GroupInput = z.input<typeof groupSchema>;
export type FundAccountInput = z.input<typeof fundAccountSchema>;
export type HouseholdInput = z.input<typeof householdSchema>;
export type Household = z.output<typeof householdSchema>;
export type CollectionInput = z.input<typeof collectionSchema>;
export type PaymentInput = z.input<typeof paymentSchema>;
export type ExpenseInput = z.input<typeof expenseSchema>;
export type NoticeInput = z.input<typeof noticeSchema>;
export type MeterTemplateInput = z.input<typeof meterTemplateSchema>;
export type MeterReadingsInput = z.input<typeof meterReadingsSchema>;
