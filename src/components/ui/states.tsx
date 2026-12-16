import type { UseQueryResult } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toAppError } from '@/lib/errors';
import { cn } from '@/lib/cn';

import { Button } from './button';
import { IconTile, type TileKind } from './icon-tile';
import { Text } from './text';

type Action = { label: string; onPress: () => void; icon?: LucideIcon };

/** Nothing here yet: one sentence and the button for the first thing to do. */
export function EmptyState({
  icon,
  kind,
  message,
  actions = [],
}: {
  icon?: LucideIcon;
  kind?: TileKind;
  message: string;
  actions?: Action[];
}) {
  return (
    <View className="items-center gap-4 px-4 py-12">
      {icon ? <IconTile icon={icon} kind={kind} size="lg" /> : null}
      <Text className="max-w-80 text-center text-text-muted">{message}</Text>
      {actions.map((action, index) => (
        <Button
          key={action.label}
          {...action}
          variant={index === 0 ? 'primary' : 'secondary'}
          className="self-stretch"
        />
      ))}
    </View>
  );
}

/** What went wrong and a "Thử lại" button. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="items-center gap-4 px-4 py-12" role="alert">
      <Text className="text-center">{message}</Text>
      {onRetry ? <Button label={t('actions.retry')} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <View aria-hidden className={cn('animate-pulse rounded-md bg-border', className)} />;
}

/** Placeholder rows shaped like a list while it loads. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View className="gap-3" aria-busy>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-20 w-full rounded-xl" />
      ))}
    </View>
  );
}

/** Loading, error and data states for a query, in one place for every screen. */
export function QueryState<T>({
  query,
  loading,
  children,
}: {
  query: UseQueryResult<T>;
  loading?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const { t } = useTranslation('errors');
  if (query.isPending) return <>{loading ?? <ListSkeleton />}</>;
  if (query.isError) {
    const error = toAppError(query.error);
    return <ErrorState message={t(error.key)} onRetry={() => void query.refetch()} />;
  }
  return <>{children(query.data)}</>;
}
