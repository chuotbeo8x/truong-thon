import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { LIMITS } from '@/core';

import { logger } from './logger';

export type PhotoSource = 'camera' | 'library';

export type PhotoResult =
  { status: 'ok'; photo: string } | { status: 'cancelled' } | { status: 'noPermission' } | { status: 'failed' };

/** Try smaller and smaller copies until one fits the size limit. */
const STEPS = [
  { width: 1280, compress: 0.6 },
  { width: 1024, compress: 0.5 },
  { width: 800, compress: 0.4 },
] as const;

/** Bytes behind a "data:...;base64," address. */
function dataBytes(base64: string): number {
  return Math.floor((base64.length * 3) / 4);
}

/**
 * The one way to get a receipt photo: from the camera or the photo library, shrunk to fit
 * LIMITS.photoMaxKb and returned as a data address ("data:image/jpeg;base64,...").
 * The same address works in <Image> on every platform and is what the data layer stores or uploads.
 */
export async function pickPhoto(source: PhotoSource): Promise<PhotoResult> {
  try {
    const useCamera = source === 'camera' && Platform.OS !== 'web';
    if (useCamera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return { status: 'noPermission' };
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const picked = useCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled || !picked.assets[0]) return { status: 'cancelled' };
    const asset = picked.assets[0];

    for (const step of STEPS) {
      const context = ImageManipulator.manipulate(asset.uri);
      if (!asset.width || asset.width > step.width) context.resize({ width: step.width });
      const image = await context.renderAsync();
      const saved = await image.saveAsync({ compress: step.compress, format: SaveFormat.JPEG, base64: true });
      if (saved.base64 && dataBytes(saved.base64) <= LIMITS.photoMaxKb * 1024) {
        return { status: 'ok', photo: `data:image/jpeg;base64,${saved.base64}` };
      }
    }
    return { status: 'failed' };
  } catch (error) {
    logger.warn('photo.pick_failed', { error });
    return { status: 'failed' };
  }
}
