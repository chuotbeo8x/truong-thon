import { Platform, Share } from 'react-native';

import { copyText } from './clipboard';
import { logger } from './logger';

export type ShareOutcome = 'shared' | 'copied' | 'failed';

/**
 * Sends a link out of the app (native share sheet / Web Share API), automatically falling back
 * to copying the message + URL to the clipboard on desktop browsers or WebViews without share support.
 */
export async function shareLink(url: string, text?: string): Promise<ShareOutcome> {
  const message = text ? `${text}\n${url}` : url;

  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { share?: (d: ShareData) => Promise<void> }) : null;
    if (nav?.share) {
      try {
        await nav.share({ title: text, text, url });
        return 'shared';
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return 'shared';
      }
    }
    return (await copyText(message)) ? 'copied' : 'failed';
  }

  try {
    await Share.share({ message, url });
    return 'shared';
  } catch (error) {
    logger.warn('share.failed', { error });
    return (await copyText(message)) ? 'copied' : 'failed';
  }
}
