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
  accountNo: z.string().trim().regex(/^[0-9A-Za-z]{4,19}$/, 'validation.accountNo'),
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
