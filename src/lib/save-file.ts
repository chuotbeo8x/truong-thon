import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { logger } from './logger';

/**
 * The one way to hand a file to the person: the browser downloads it; a phone opens its share
 * menu so they can save it or send it on Zalo. Returns false when it couldn't.
 */
export async function saveFile(name: string, bytes: Uint8Array, mimeType: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeType }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return true;
    }
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    file.write(bytes);
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
    return true;
  } catch (error) {
    logger.warn('save_file.failed', { error });
    return false;
  }
}
