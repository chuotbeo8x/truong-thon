import { router } from 'expo-router';
import { House, Search } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { Button, EmptyState, Icon, Input, ListItem, QueryState, Separator, Text } from '@/components/ui';
import { can, houseNumberKey, removeVietnameseMarks } from '@/core';
import { GroupTabScreen } from '@/features/groups/group-screen';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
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
              <View className="flex-row items-center gap-2">
                <Icon as={Search} tone="muted" size={20} />
                <Input
                  className="flex-1"
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('household.search')}
                  accessibilityLabel={t('household.search')}
                />
              </View>
              <Text variant="muted">
                {query.trim()
                  ? t('household.found', { count: shown.length })
                  : t('household.count', { count: list.length })}
              </Text>
              <FlatList
                data={shown}
                keyExtractor={(h) => h.id}
                ItemSeparatorComponent={Separator}
                className="flex-1 rounded-lg border border-border"
                ListEmptyComponent={<EmptyState message={t('household.noMatch')} />}
                renderItem={({ item: h }) => (
                  <ListItem
                    title={t('household.houseNo', { houseNo: h.houseNo })}
                    subtitle={[h.name, h.phone ? formatPhone(h.phone) : t('household.noPhone')].filter(Boolean).join(' · ')}
                    onPress={() =>
                      router.push({ pathname: '/g/[groupId]/household/[householdId]', params: { groupId, householdId: h.id } })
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
