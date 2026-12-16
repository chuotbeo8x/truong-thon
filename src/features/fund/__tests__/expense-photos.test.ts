import { createExpenseWithPhotos } from '../fund';

const mockSent: string[] = [];
const mockKept: unknown[] = [];
let mockOnline = true;
const mockCreate = jest.fn(async () => 'e1');
const mockAddPhoto = jest.fn(async (_g: string, _e: string, dataUrl: string) => {
  if (dataUrl.endsWith('big')) throw new Error('limit_photos');
  mockSent.push(dataUrl);
});

jest.mock('@/data', () => ({
  data: {
    createExpense: (...args: unknown[]) => mockCreate(...(args as [])),
    addExpensePhoto: (...args: [string, string, string]) => mockAddPhoto(...args),
  },
}));
jest.mock('@/features/offline/offline', () => ({
  newClientId: () => 'c',
  useOutbox: () => [],
  sendOrKeep: async (item: unknown, send: () => Promise<unknown>) => {
    if (mockOnline) return send();
    mockKept.push(item);
    return null;
  },
}));

const input = { amount: 50_000, note: 'Mua bóng đèn', spentOn: '2026-12-12' };

describe('saving an expense with receipt photos', () => {
  beforeEach(() => {
    mockSent.length = 0;
    mockKept.length = 0;
  });

  it('with network, saves the expense and sends each photo', async () => {
    mockOnline = true;
    await expect(createExpenseWithPhotos('g1', input, ['data:a', 'data:b'])).resolves.toEqual({
      expenseId: 'e1',
      waiting: 0,
      failed: 0,
    });
    expect(mockSent).toEqual(['data:a', 'data:b']);
  });

  it('without network for the photos, the expense is still saved and the photos wait on the phone', async () => {
    mockOnline = false;
    await expect(createExpenseWithPhotos('g1', input, ['data:a', 'data:b'])).resolves.toMatchObject({ waiting: 2 });
    expect(mockKept).toEqual([
      expect.objectContaining({ kind: 'photo', expenseId: 'e1', dataUrl: 'data:a' }),
      expect.objectContaining({ kind: 'photo', expenseId: 'e1', dataUrl: 'data:b' }),
    ]);
  });

  it('a photo the group refuses is counted, and the others still go', async () => {
    mockOnline = true;
    await expect(createExpenseWithPhotos('g1', input, ['data:big', 'data:b'])).resolves.toMatchObject({ failed: 1 });
    expect(mockSent).toEqual(['data:b']);
  });
});
