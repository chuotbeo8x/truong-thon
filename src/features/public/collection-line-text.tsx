import { Text } from '@/components/ui';
import type { Collection } from '@/data';
import { useCollectionLine } from '@/features/fund/collection-line';

/** "Mỗi nhà 200.000 đ · Hạn 20/12/2026" under a collection's name. */
export function CollectionLineText({ collection }: { collection: Collection }) {
  const line = useCollectionLine();
  return <Text variant="muted">{line(collection)}</Text>;
}
