import { router } from 'expo-router';
import { House, Search } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { Button, EmptyState, Icon, Input, ListItem, QueryState, Separator, SURFACE, Text } from '@/components/ui';
import { can, houseNumberKey, removeVietnameseMarks } from '@/core';
import { GroupTabScreen } from '@/features/groups/group-screen';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/format';

function searchKey(text: string): string {
  return removeVietnameseMarks(text).toLowerCase();
}

export default function HouseholdsTab() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const households = useHouseholds(groupId);
  const [query, setQuery] = useState('');
  const role = group.data?.role ?? null;
  const mayAdd = can(role, 'household.create');
  const add = () => router.push({ pathname: '/g/[groupId]/household/new', params: { groupId } });
  const paste = () => router.push({ pathname: '/g/[groupId]/household/paste', params: { groupId } });

  const shown = useMemo(() => {
    const q = searchKey(query.trim());
    if (!q) return households.data ?? [];
    return (households.data ?? []).filter(
      (h) => houseNumberKey(h.houseNo).includes(q) || searchKey(h.name).includes(q) || (h.phone ?? '').includes(q),
    );
  }, [households.data, query]);

  return (
    <GroupTabScreen
      title={t('tabs.households')}
      hero={
        households.data?.length ? (
          <Text className="font-bold text-2xl text-brand-foreground">
            {t('household.count', { count: households.data.length })}
          </Text>
        ) : null
      }
      scroll={false}
      footer={
        mayAdd && households.data?.length ? (
          <View className="flex-row gap-2">
            <Button className="flex-1" label={t('household.add')} onPress={add} />
            <Button className="flex-1" variant="secondary" label={t('household.pasteExcel')} onPress={paste} />
          </View>
        ) : null
      }
    >
      <QueryState query={households}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState
              icon={House}
              message={t('household.emptyList')}
              actions={
                mayAdd
                  ? [
                      { label: t('household.add'), onPress: add },
                      { label: t('household.pasteExcel'), onPress: paste },
                    ]
                  : []
              }
            />
          ) : (
            <View className="flex-1 gap-3">
              <View className="justify-center">
                <View className="absolute left-3 z-10" pointerEvents="none">
                  <Icon as={Search} tone="muted" size={20} />
                </View>
                <Input
                  className="rounded-xl pl-10 shadow-card"
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('household.search')}
                  accessibilityLabel={t('household.search')}
                />
              </View>
              {query.trim() ? <Text variant="muted">{t('household.found', { count: shown.length })}</Text> : null}
              <FlatList
                data={shown}
                keyExtractor={(h) => h.id}
                ItemSeparatorComponent={Separator}
                className={cn(SURFACE, 'flex-1')}
                ListEmptyComponent={<EmptyState message={t('household.noMatch')} />}
                renderItem={({ item: h }) => (
                  <ListItem
                    house={h.houseNo}
                    title={h.name || t('household.houseNo', { houseNo: h.houseNo })}
                    subtitle={h.phone ? formatPhone(h.phone) : t('household.noPhone')}
                    onPress={() =>
                      router.push({
                        pathname: '/g/[groupId]/household/[householdId]',
                        params: { groupId, householdId: h.id },
                      })
                    }
                  />
                )}
              />
            </View>
          )
        }
      </QueryState>
    </GroupTabScreen>
  );
}
