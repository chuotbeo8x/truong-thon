import { Platform } from 'react-native';

import { appUrl, collectionPageUrl, inviteUrl, leadershipUrl, noticePageUrl, pollPageUrl, privacyPageUrl, publicPageUrl } from '../links';

describe('shareable links', () => {
  const originalWebUrl = process.env.EXPO_PUBLIC_WEB_URL;
  const originalBaseUrl = process.env.EXPO_BASE_URL;
  const originalOs = Platform.OS;

  afterEach(() => {
    process.env.EXPO_PUBLIC_WEB_URL = originalWebUrl;
    process.env.EXPO_BASE_URL = originalBaseUrl;
    Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
  });

  it('uses EXPO_PUBLIC_WEB_URL (with trailing slash removed) even on mobile', () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://chuotbeo8x.github.io/truong-thon/';
    expect(publicPageUrl('tnxk')).toBe('https://chuotbeo8x.github.io/truong-thon/t/tnxk');
    expect(inviteUrl('abc')).toBe('https://chuotbeo8x.github.io/truong-thon/moi/abc');
    expect(noticePageUrl('tnxk', 'n1')).toBe('https://chuotbeo8x.github.io/truong-thon/t/tnxk/n/n1');
    expect(collectionPageUrl('tnxk', 'c1')).toBe('https://chuotbeo8x.github.io/truong-thon/t/tnxk/c/c1');
    expect(leadershipUrl('tok')).toBe('https://chuotbeo8x.github.io/truong-thon/nhan-quyen/tok');
    expect(pollPageUrl('tnxk', 'p1')).toBe('https://chuotbeo8x.github.io/truong-thon/t/tnxk/p/p1');
    expect(privacyPageUrl('tnxk')).toBe('https://chuotbeo8x.github.io/truong-thon/t/tnxk/du-lieu');
  });

  it('falls back to window.location.origin and EXPO_BASE_URL on web', () => {
    delete process.env.EXPO_PUBLIC_WEB_URL;
    process.env.EXPO_BASE_URL = '/truong-thon';
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      value: { location: { origin: 'https://chuotbeo8x.github.io' } },
      configurable: true,
    });
    try {
      expect(appUrl('/t/tnxk')).toBe('https://chuotbeo8x.github.io/truong-thon/t/tnxk');
    } finally {
      Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true });
    }
  });
});
