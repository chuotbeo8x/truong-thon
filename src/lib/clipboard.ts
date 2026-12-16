import * as Clipboard from 'expo-clipboard';
import { Platform } from 'react-native';

import { logger } from './logger';

/** Copies text to the device/browser clipboard. Returns false only if clipboard access fails. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch (error) {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(el);
        if (ok) return true;
      } catch {
        // Fall through to warning log below.
      }
    }
    logger.warn('clipboard.copy_failed', { error });
    return false;
  }
}
