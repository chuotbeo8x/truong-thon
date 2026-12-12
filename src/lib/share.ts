import { Share } from 'react-native';

import { logger } from './logger';

/**
 * The one way to send a link out of the app: opens the phone's share list (Zalo, Messenger, SMS...).
 * Returns false when the share list could not open, so the screen can say so.
 */
export async function shareLink(url: string, text?: string): Promise<boolean> {
  try {
    const message = text ? `${text}\n${url}` : url;
    await Share.share({ message, url });
    return true;
  } catch (error) {
    logger.warn('share.failed', { error });
    return false;
  }
}
