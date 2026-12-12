import { ArrowLeft } from '@/components/ui/icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';

import { IconButton } from './button';
import { Text } from './text';

export type ScreenProps = {
  title?: string;
  /** Small line above the title, such as the group's name. */
  eyebrow?: string;
  /** Show a back arrow; goes to `backTo` when there is no history (opened from a link). */
  back?: boolean;
  backTo?: string;
  right?: ReactNode;
  /** Sticky area under the content, for the screen's main button. */
  footer?: ReactNode;
  scroll?: boolean;
  /** Tab screens sit above the tab bar and need no bottom inset. */
  inTabs?: boolean;
  children: ReactNode;
  className?: string;
};

/** Page frame: safe areas, title row, centered content up to 1024px, optional sticky footer. */
export function Screen({ title, eyebrow, back, backTo, right, footer, scroll = true, inTabs, children, className }: ScreenProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (backTo) router.replace(backTo as never);
  };
  const body = <View className={cn('w-full max-w-screen gap-6 self-center p-4', className)}>{children}</View>;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
    >
      {title || back || right ? (
        <View className="w-full max-w-screen flex-row items-center gap-2 self-center px-2 py-2">
          {back ? <IconButton icon={ArrowLeft} label={t('actions.back')} onPress={goBack} /> : <View className="w-2" />}
          <View className="flex-1">
            {eyebrow ? (
              <Text variant="caption" numberOfLines={1}>
                {eyebrow}
              </Text>
            ) : null}
            <Text variant="title" numberOfLines={2}>
              {title}
            </Text>
          </View>
          {right}
        </View>
      ) : null}
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pb-8">
          {body}
        </ScrollView>
      ) : (
        <View className="flex-1">{body}</View>
      )}
      {footer ? (
        <View
          className="w-full border-t border-border bg-background"
          style={{ paddingBottom: inTabs ? 8 : insets.bottom + 8 }}
        >
          <View className="w-full max-w-screen gap-2 self-center px-4 pt-2">{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** A titled block inside a screen. */
export function Section({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View className="gap-3">
      {title || right ? (
        <View className="flex-row items-center gap-2">
          {title ? (
            <Text variant="heading" className="flex-1">
              {title}
            </Text>
          ) : null}
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}
