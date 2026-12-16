import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import i18n from '@/lib/i18n';

import StartScreen from '../index';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockSignInMutate = jest.fn();

let mockReturnTo: string | null = null;
let mockRecentGroups: { slug: string; name: string; area: string; visitedAt: string }[] = [];

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
  },
}));
jest.mock('@/components/ui/icons', () => new Proxy({}, { get: (_, name) => (name === '__esModule' ? false : () => null) }));
jest.mock('@/data', () => ({
  DEMO_SLUG: 'to-22-hoa-binh',
  data: { kind: 'server' },
}));
jest.mock('@/features/public/public', () => ({
  useRecentGroups: () => ({ data: mockRecentGroups }),
}));
jest.mock('@/features/session/session', () => ({
  useCurrentUser: () => ({ isPending: false, data: null }),
  useSignIn: () => ({ mutate: mockSignInMutate, isPending: false, error: null }),
}));
jest.mock('@/features/session/return-to', () => ({
  peekReturnToSync: () => mockReturnTo,
  readReturnTo: async () => mockReturnTo,
  clearReturnTo: jest.fn(async () => {}),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('resident-first start screen /', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('vi');
  });

  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockSignInMutate.mockClear();
    mockReturnTo = null;
    mockRecentGroups = [];
  });

  it('hides Google login by default and opens a group by pasted link or slug', async () => {
    mockRecentGroups = [{ slug: 'to-22', name: 'Tổ 22', area: 'Hoà Bình', visitedAt: '2026-12-15T00:00:00.000Z' }];
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <StartScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Mở trang của tổ')).toBeTruthy();
    expect(screen.getByText('Tổ 22')).toBeTruthy();
    expect(screen.queryByText('Đăng nhập bằng Google')).toBeNull();

    await fireEvent.changeText(screen.getByPlaceholderText('Dán link hoặc mã trang...'), 'https://truong-thon.web.app/t/to-99');
    await fireEvent.press(screen.getByText('Mở trang tổ'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/t/[slug]', params: { slug: 'to-99' } });

    await fireEvent.press(screen.getByText('Dành cho tổ trưởng & người giúp việc'));
    expect(screen.getByText('Đăng nhập bằng Google')).toBeTruthy();
  });

  it('auto-opens the leader login sheet when returning from a protected route', async () => {
    mockReturnTo = '/groups';
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <StartScreen />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Đăng nhập bằng Google')).toBeTruthy();
  });
});
