import { ArrowLeft } from '@/components/ui/icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';

import { IconButton } from './button';
import { Text } from './text';

const printHidden = { dataSet: { printHidden: true } } as unknown as ViewProps;

export type ScreenProps = {
  title?: string;
  /** Small line above the title, such as the group's name. */
  eyebrow?: string;
  /** Show a back arrow; goes to `backTo` when there is no history (opened from a link). */
  back?: boolean;
  backTo?: string;
  right?: ReactNode;
  /**
   * Main screens (a group's tabs, the households' page, the start page) open on the blue band,
   * like the name plate at the top of a street. `hero` adds what matters most there, such as the fund's balance.
   */
  brand?: boolean;
  hero?: ReactNode;
  /** Sticky area under the content, for the screen's main button. */
  footer?: ReactNode;
  scroll?: boolean;
  /** Tab screens sit above the tab bar and need no bottom inset. */
  inTabs?: boolean;
  children: ReactNode;
  className?: string;
};

/** Page frame: safe areas, title row or blue band, centered content up to 1024px, optional sticky footer. */
export function Screen({
  title,
  eyebrow,
  back,
  backTo,
  right,
  brand,
  hero,
  footer,
  scroll = true,
  inTabs,
  children,
  className,
}: ScreenProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (backTo) router.replace(backTo as never);
  };
  const tone = brand ? 'onBrand' : 'text';
  const titleRow =
    title || back || right ? (
      <View {...(brand ? {} : printHidden)} className="w-full max-w-screen flex-row items-center gap-2 self-center px-2 py-2">
        {back ? (
          <IconButton icon={ArrowLeft} label={t('actions.back')} tone={tone} onPress={goBack} />
        ) : (
          <View className="w-2" />
        )}
        <View className="flex-1">
          {eyebrow ? (
            <Text variant="muted" numberOfLines={1} className={cn(brand && 'font-medium text-brand-foreground/80')}>
              {eyebrow}
            </Text>
          ) : null}
          <Text variant="title" numberOfLines={2} className={cn(brand && 'text-brand-foreground')}>
            {title}
          </Text>
        </View>
        {right}
      </View>
    ) : null;

  // On a brand screen the band ends in a rounded edge that the page slides under, so the
  // content reads as a sheet laid over the band rather than a second flat area.
  const band = brand ? (
    <View className="bg-brand" style={{ paddingTop: insets.top }}>
      {titleRow}
      {hero ? <View className="w-full max-w-screen self-center px-4 pb-4 pt-1">{hero}</View> : null}
      <View className="h-6" />
    </View>
  ) : null;
  const body = (
    <View className={cn('w-full max-w-screen gap-6 self-center p-4', brand && 'pt-6', !scroll && 'flex-1', className)}>
      {children}
    </View>
  );
  const sheet = brand ? (
    <View className={cn('-mt-6 rounded-t-2xl bg-background', scroll ? 'grow pb-8' : 'flex-1')}>{body}</View>
  ) : (
    body
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className={cn('flex-1', brand ? 'bg-brand' : 'bg-background')}
      style={brand ? undefined : { paddingTop: insets.top }}
    >
      {brand ? null : titleRow}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          className="bg-background"
          contentContainerClassName={cn('grow', brand ? 'bg-brand' : 'pb-8')}
        >
          {band}
          {sheet}
        </ScrollView>
      ) : (
        <View className={cn('flex-1', brand ? 'bg-brand' : 'bg-background')}>
          {band}
          {sheet}
        </View>
      )}
      {footer ? (
        <View
          {...printHidden}
          className="w-full border-t border-border/70 bg-surface shadow-card"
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
