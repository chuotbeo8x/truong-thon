import { Platform } from 'react-native';

import { appUrl, collectionPageUrl, inviteUrl, leadershipUrl, noticePageUrl, pollPageUrl, privacyPageUrl, publicPageUrl } from '../links';

describe('shareable links', () => {
  const originalWebUrl = process.env.EXPO_PUBLIC_WEB_URL;
  const originalOs = Platform.OS;

  afterEach(() => {
    process.env.EXPO_PUBLIC_WEB_URL = originalWebUrl;
    Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
  });

  it('uses EXPO_PUBLIC_WEB_URL (with trailing slash removed) even on mobile', () => {
    process.env.EXPO_PUBLIC_WEB_URL = 'https://truong-thon.web.app/';
    expect(publicPageUrl('tnxk')).toBe('https://truong-thon.web.app/t/tnxk');
    expect(inviteUrl('abc')).toBe('https://truong-thon.web.app/moi/abc');
    expect(noticePageUrl('tnxk', 'n1')).toBe('https://truong-thon.web.app/t/tnxk/n/n1');
    expect(collectionPageUrl('tnxk', 'c1')).toBe('https://truong-thon.web.app/t/tnxk/c/c1');
    expect(leadershipUrl('tok')).toBe('https://truong-thon.web.app/nhan-quyen/tok');
    expect(pollPageUrl('tnxk', 'p1')).toBe('https://truong-thon.web.app/t/tnxk/p/p1');
    expect(privacyPageUrl('tnxk')).toBe('https://truong-thon.web.app/t/tnxk/du-lieu');
  });

  it('falls back to window.location.origin on web', () => {
    delete process.env.EXPO_PUBLIC_WEB_URL;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      value: { location: { origin: 'https://truong-thon.web.app' } },
      configurable: true,
    });
    try {
      expect(appUrl('/t/tnxk')).toBe('https://truong-thon.web.app/t/tnxk');
    } finally {
      Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true });
    }
  });
});
