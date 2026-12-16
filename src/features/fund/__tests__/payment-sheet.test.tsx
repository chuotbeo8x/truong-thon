import { fireEvent, render, screen } from '@testing-library/react-native';

import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Collection, Payment } from '@/data';
import i18n from '@/lib/i18n';

import { PaymentSheet } from '../payment-sheet';

const mockTheirs: Payment = {
  id: 'p9',
  householdId: 'h4',
  houseNo: '4',
  amount: 200_000,
  method: 'cash',
  paidOn: '2026-12-12',
  edits: [],
  recordedBy: 'Chị Hoa',
  recordedAt: '2026-12-12T02:12:00.000Z',
};

const mockIdle = { mutate: jest.fn(), isPending: false, error: null };
let mockRecordError: unknown = null;

jest.mock('../fund', () => ({
  useRecordPayment: () => ({ ...mockIdle, error: mockRecordError }),
  useEditPayment: () => mockIdle,
  useRemovePayment: () => mockIdle,
  useSetExempt: () => mockIdle,
  useCollection: () => ({ data: { payments: [mockTheirs] } }),
}));
jest.mock('../../groups/use-group-id', () => ({ useGroupId: () => 'g1' }));
// Icons are plain pictures here; the real ones are ES modules the test runner doesn't load.
jest.mock('@/components/ui/icons', () => new Proxy({}, { get: (_, name) => (name === '__esModule' ? false : () => null) }));
jest.mock('@/components/ui/toast', () => ({ useToast: () => jest.fn() }));

const collection = { id: 'c1', name: 'Quỹ Tết', kind: 'fixed', fixedAmount: 200_000, lockedAt: null } as Collection;
const household = { id: 'h4', houseNo: '4', name: 'Bà Lan' };

describe('payment sheet when someone else recorded the house first', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('vi');
  });

  it('says who recorded it and when, and opens their payment to change', async () => {
    mockRecordError = new Error('payments_one_per_household');
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <PaymentSheet collection={collection} household={household} onClose={jest.fn()} />
      </SafeAreaProvider>,
    );
    expect(screen.getByText(/Nhà này đã được Chị Hoa ghi lúc/)).toBeTruthy();
    expect(screen.queryByText('Ghi đã nộp')).toBeNull();

    mockRecordError = null; // the form opened for their payment starts with nothing sent yet
    await fireEvent.press(screen.getByText('Sửa lần ghi này'));
    expect(screen.queryByText(/Nhà này đã được/)).toBeNull();
    expect(screen.getByText(/^Chị Hoa ghi lúc .* ngày 12\/12\/2026$/)).toBeTruthy();
    expect(screen.getByText('Lưu')).toBeTruthy();
  });
});
