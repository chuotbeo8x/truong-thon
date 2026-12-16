import { can } from '../roles';
import { collectionSchema, createGroupSchema, groupSchema, householdSchema } from '../schemas';

describe('can', () => {
  it('lets a helper record and edit notices/expenses but not delete them', () => {
    expect(can('helper', 'payment.record')).toBe(true);
    expect(can('helper', 'collection.delete')).toBe(false);
    expect(can('helper', 'collection.unlock')).toBe(false);
    expect(can('helper', 'notice.edit')).toBe(true);
    expect(can('helper', 'notice.delete')).toBe(false);
    expect(can('helper', 'expense.edit')).toBe(true);
    expect(can('helper', 'expense.delete')).toBe(false);

    expect(can('leader', 'notice.edit')).toBe(true);
    expect(can('leader', 'notice.delete')).toBe(true);
    expect(can('leader', 'expense.edit')).toBe(true);
    expect(can('leader', 'expense.delete')).toBe(true);
    expect(can('leader', 'group.delete')).toBe(true);

    expect(can(null, 'payment.record')).toBe(false);
    expect(can(null, 'notice.edit')).toBe(false);
    expect(can(null, 'expense.edit')).toBe(false);
  });
});

describe('schemas', () => {
  it('cleans a household and normalizes phones', () => {
    const parsed = householdSchema.parse({ houseNo: ' 15 ', phone: '+84 912 345 678', proxyPhone: '' });
    expect(parsed).toEqual({ houseNo: '15', name: '', phone: '0912345678', proxyPhone: null, note: '' });
  });

  it('returns an error key for a bad phone', () => {
    const result = householdSchema.safeParse({ houseNo: '1', phone: '123', proxyPhone: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('validation.invalidPhone');
  });

  it('needs an amount for a fixed collection only', () => {
    const base = { name: 'Quỹ khuyến học 2027', dueOn: null };
    expect(collectionSchema.safeParse({ ...base, kind: 'voluntary', fixedAmount: null }).success).toBe(true);
    expect(collectionSchema.safeParse({ ...base, kind: 'fixed', fixedAmount: null }).success).toBe(false);
    expect(collectionSchema.safeParse({ ...base, kind: 'fixed', fixedAmount: 100000 }).success).toBe(true);
  });

  it('upper-cases the group code', () => {
    expect(groupSchema.parse({ name: 'Tập thể TNXK', code: 'tnxk' }).code).toBe('TNXK');
    expect(groupSchema.safeParse({ name: 'x', code: 'T' }).success).toBe(false);
  });

  it('allows creating a group without a bank account, or validates full bank details when started', () => {
    expect(
      createGroupSchema.safeParse({
        name: 'Tổ 22',
        area: '',
        code: 'TO22',
        bankBin: '',
        accountNo: '',
        accountName: '',
      }).success,
    ).toBe(true);
    expect(
      createGroupSchema.safeParse({
        name: 'Tổ 22',
        area: '',
        code: 'TO22',
        bankBin: '',
        accountNo: '12345678',
        accountName: '',
      }).success,
    ).toBe(false);
  });
});
