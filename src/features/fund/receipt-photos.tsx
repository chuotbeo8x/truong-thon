import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, View } from 'react-native';

import { Button, FormField, IconButton, useToast } from '@/components/ui';
import { Camera, ImagePlus, X } from '@/components/ui/icons';
import { LIMITS } from '@/core';
import { pickPhoto, type PhotoSource } from '@/lib/photos';

type PickerProps = { value: string[]; onChange: (photos: string[]) => void; label?: string; hint?: string };

/** Up to LIMITS.photosPerExpense receipt photos, with remove buttons. */
export function ReceiptPhotoPicker({ value, onChange, label, hint }: PickerProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState<PhotoSource | null>(null);
  const full = value.length >= LIMITS.photosPerExpense;

  const add = async (source: PhotoSource) => {
    setBusy(source);
    const result = await pickPhoto(source);
    setBusy(null);
    if (result.status === 'ok') onChange([...value, result.photo]);
    else if (result.status === 'noPermission') toast(t('expense.photoNoPermission'));
    else if (result.status === 'failed') toast(t('expense.photoFailed'));
  };

  return (
    <FormField
      label={label ?? t('expense.photos')}
      optionalLabel={t('form.optional')}
      hint={hint ?? t('expense.photoHint', { max: LIMITS.photosPerExpense })}
    >
      {value.length > 0 ? (
        <View className="flex-row flex-wrap gap-3">
          {value.map((photo, i) => (
            <View key={i} className="relative">
              <Image
                source={{ uri: photo }}
                accessibilityLabel={t('expense.photoN', { n: i + 1 })}
                style={{ width: 88, height: 88, borderRadius: 8 }}
                contentFit="cover"
              />
              <IconButton
                icon={X}
                label={t('expense.removePhoto', { n: i + 1 })}
                className="absolute -right-3 -top-3 rounded-full bg-surface"
                onPress={() => onChange(value.filter((_, j) => j !== i))}
              />
            </View>
          ))}
        </View>
      ) : null}
      {!full ? (
        <View className="flex-row gap-3">
          {Platform.OS !== 'web' ? (
            <Button
              className="flex-1"
              variant="secondary"
              icon={Camera}
              label={t('expense.takePhoto')}
              loading={busy === 'camera'}
              disabled={busy !== null}
              onPress={() => void add('camera')}
            />
          ) : null}
          <Button
            className="flex-1"
            variant="secondary"
            icon={ImagePlus}
            label={t('expense.choosePhoto')}
            loading={busy === 'library'}
            disabled={busy !== null}
            onPress={() => void add('library')}
          />
        </View>
      ) : null}
    </FormField>
  );
}

/** A row of receipt thumbnails; tapping one opens it full screen. */
export function ReceiptPhotos({ photos }: { photos: string[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | null>(null);
  if (photos.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-3">
      {photos.map((photo, i) => (
        <Pressable
          key={i}
          role="button"
          accessibilityLabel={t('expense.openPhoto', { n: i + 1 })}
          onPress={() => setOpen(i)}
        >
          <Image source={{ uri: photo }} style={{ width: 72, height: 72, borderRadius: 8 }} contentFit="cover" />
        </Pressable>
      ))}
      <Modal visible={open !== null} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <View className="bg-black/90 flex-1 p-4">
          <View className="items-end">
            <IconButton icon={X} tone="onBrand" label={t('actions.close')} onPress={() => setOpen(null)} />
          </View>
          {open !== null ? (
            <Image
              source={{ uri: photos[open] }}
              accessibilityLabel={t('expense.photoN', { n: open + 1 })}
              style={{ flex: 1 }}
              contentFit="contain"
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}
