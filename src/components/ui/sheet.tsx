import { X } from '@/components/ui/icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from './button';
import { Text } from './text';

export type SheetProps = { open: boolean; onClose: () => void; title: string; children: ReactNode };

/** Panel that slides up from the bottom (centered on wide screens) for short tasks. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <Pressable accessibilityLabel={t('actions.close')} onPress={onClose} className="flex-1 bg-text/40" />
        <View
          role="dialog"
          aria-modal
          aria-label={title}
          className="max-h-[85%] w-full self-center rounded-t-lg bg-background md:max-w-screen-sm"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="flex-row items-center gap-2 px-4 pt-2">
            <Text variant="heading" className="flex-1">
              {title}
            </Text>
            <IconButton icon={X} label={t('actions.close')} onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-4 pb-2">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
