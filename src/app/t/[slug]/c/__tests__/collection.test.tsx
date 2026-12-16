import { fireEvent, render, screen } from '@testing-library/react-native';
import { createElement as mockCreateElement } from 'react';
import { View as mockView } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { PublicCollection, PublicGroup, PublicHouse } from '@/data';
import i18n from '@/lib/i18n';

import PublicCollectionScreen from '../[collectionId]';

let mockRememberedId: string | null = 'h1';

const mockGroup: PublicGroup = {
  slug: 'to-22',
  name: 'Tổ 22',
  area: 'Hoà Bình',
  code: 'TO22',
  bankBin: '970436',
  accountNo: '0123456789',
  accountName: 'NGUYEN VAN A',
};

const mockHouses: PublicHouse[] = [
  { id: 'h1', houseNo: '1' },
  { id: 'h2', houseNo: '2' },
];

const mockCollection: PublicCollection = {
  id: 'c1',
  name: 'Tiền nước 12/2026',
  kind: 'meter',
  fixedAmount: null,
  dueOn: null,
  showAmounts: true,
  lockedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  meter: {
    templateId: 'm1',
    unit: 'm³',
    charges: [],
    billAmount: 300_000,
    otherBills: null,
    readings: [
      { householdId: 'h1', houseNo: '1', prev: 10, curr: 20 },
      { householdId: 'h2', houseNo: '2', prev: 5, curr: 15 },
    ],
    billPhotos: ['https://example.com/utility-bill.jpg'],
  },
  contributions: [{ houseNo: '1', amount: 150_000, edited: false }],
  collected: 150_000,
};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ slug: 'to-22', collectionId: 'c1' }),
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => false },
}));
jest.mock('@/components/ui/icons', () => new Proxy({}, { get: (_, name) => (name === '__esModule' ? false : () => null) }));
jest.mock('@/components/ui/toast', () => ({ useToast: () => jest.fn() }));
jest.mock('expo-image', () => ({
  Image: () => mockCreateElement(mockView, { testID: 'bill-photo' }),
}));
jest.mock('react-native-qrcode-svg', () => {
  return function MockQRCode() {
    return mockCreateElement(mockView, { testID: 'vietqr-code' });
  };
});
jest.mock('@/data', () => ({ IS_DEMO: false }));
jest.mock('@/features/public/public', () => ({
  usePublicPage: () => ({ isPending: false, isError: false, data: { group: mockGroup } }),
  usePublicHouses: () => ({ isPending: false, isError: false, data: mockHouses }),
  usePublicCollection: () => ({ isPending: false, isError: false, data: mockCollection }),
  useRememberedHouse: () => ({ householdId: mockRememberedId, remember: jest.fn() }),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('public collection screen /t/[slug]/c/[collectionId]', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('vi');
  });

  it('hides VietQR by default for an already-paid house and reveals it only when toggled', async () => {
    mockRememberedId = 'h1';
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <PublicCollectionScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Nhà 1 đã nộp xong khoản này')).toBeTruthy();
    expect(screen.getByText('Ảnh hoá đơn gốc')).toBeTruthy();
    expect(screen.getAllByTestId('bill-photo')).toHaveLength(1);
    expect(screen.queryByTestId('vietqr-code')).toBeNull();

    await fireEvent.press(screen.getByText('Vẫn mở mã QR (nộp hộ/bổ sung)'));
    expect(screen.getByTestId('vietqr-code')).toBeTruthy();
  });

  it('shows VietQR immediately for an unpaid house', async () => {
    mockRememberedId = 'h2';
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <PublicCollectionScreen />
      </SafeAreaProvider>,
    );

    expect(screen.queryByText(/đã nộp xong/)).toBeNull();
    expect(screen.getByTestId('vietqr-code')).toBeTruthy();
  });
});
