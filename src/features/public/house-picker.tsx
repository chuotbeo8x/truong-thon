import { House } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { FormField, HousePlate, Icon, Input, QueryState, Sheet, Text } from '@/components/ui';
import type { PublicHouse } from '@/data';
import { cn } from '@/lib/cn';

import { usePublicHouses } from './public';

/** Pick one house number. Households see numbers only, never names. */
export function HousePicker({
  slug,
  value,
  onChange,
}: {
  slug: string;
  value: string | null;
  onChange: (house: PublicHouse) => void;
}) {
  const { t } = useTranslation();
  const houses = usePublicHouses(slug);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const picked = houses.data?.find((h) => h.id === value);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (houses.data ?? []).filter((h) => !q || h.houseNo.toLowerCase().includes(q));
  }, [houses.data, search]);

  return (
    <FormField label={t('public.yourHouse')}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={picked ? t('public.houseNo', { houseNo: picked.houseNo }) : t('public.pickHouse')}
        onPress={() => setOpen(true)}
        className="min-h-12 flex-row items-center gap-3 rounded-md border border-border bg-surface px-3"
      >
        {picked ? <HousePlate houseNo={picked.houseNo} size="sm" /> : <Icon as={House} size={20} tone="muted" />}
        <Text className={cn('flex-1', !picked && 'text-text-muted')}>
          {picked ? t('public.houseNo', { houseNo: picked.houseNo }) : t('public.pickHouse')}
        </Text>
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('public.pickHouse')}>
        <Input
          value={search}
          onChangeText={setSearch}
          placeholder={t('public.searchHouse')}
          accessibilityLabel={t('public.searchHouse')}
          keyboardType="numbers-and-punctuation"
        />
        <QueryState query={houses}>
          {() =>
            shown.length === 0 ? (
              <Text variant="muted">{t('public.noHouse')}</Text>
            ) : (
              <View className="flex-row flex-wrap gap-2">
                {shown.map((h) => (
                  <Pressable
                    key={h.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: h.id === value }}
                    accessibilityLabel={t('public.houseNo', { houseNo: h.houseNo })}
                    onPress={() => {
                      onChange(h);
                      setOpen(false);
                      setSearch('');
                    }}
                    className="rounded-md active:opacity-70"
                  >
                    <HousePlate houseNo={h.houseNo} size="lg" selected={h.id === value} />
                  </Pressable>
                ))}
              </View>
            )
          }
        </QueryState>
      </Sheet>
    </FormField>
  );
}
