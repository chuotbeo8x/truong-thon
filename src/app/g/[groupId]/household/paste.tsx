import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  ChoiceGroup,
  FormField,
  Input,
  QueryState,
  Screen,
  Section,
  Text,
  useToast,
} from '@/components/ui';
import { findConflicts, houseNumberKey, parsePastedHouseholds, type ImportRow, type MergeChoice } from '@/core';
import type { ImportItem } from '@/data';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds, useImportHouseholds } from '@/features/households/households';
import { HouseholdNoticeGate } from '@/features/privacy/household-notice-gate';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatPhone } from '@/lib/format';

export default function PasteHouseholdsScreen() {
  return (
    <HouseholdNoticeGate>
      <PasteHouseholds />
    </HouseholdNoticeGate>
  );
}

function PasteHouseholds() {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const households = useHouseholds(groupId);
  const importRows = useImportHouseholds(groupId);
  const [text, setText] = useState('');
  const [preview, setPreview] = useState(false);
  const [choices, setChoices] = useState<Record<number, MergeChoice>>({});

  const rows = useMemo(() => (preview ? parsePastedHouseholds(text) : []), [preview, text]);
  const conflicts = useMemo(
    () =>
      new Set(
        findConflicts(
          rows,
          (households.data ?? []).map((h) => h.houseNo),
        ).map((r) => r.line),
      ),
    [rows, households.data],
  );
  const good = rows.filter((r) => r.errors.length === 0);
  const bad = rows.filter((r) => r.errors.length > 0);
  const choiceFor = (row: ImportRow): MergeChoice => choices[row.line] ?? 'keepOld';
  const toAdd = good.filter((r) => !conflicts.has(r.line) || choiceFor(r) !== 'keepOld').length;

  const submit = () => {
    const items: ImportItem[] = good.map((r) => ({
      houseNo: r.houseNo,
      name: r.name,
      phone: r.phone,
      proxyPhone: r.proxyPhone,
      choice: conflicts.has(r.line) ? choiceFor(r) : undefined,
    }));
    importRows.mutate(items, {
      onSuccess: (added) => {
        toast(t('paste.done', { count: added }));
        if (router.canGoBack()) router.back();
        else router.replace({ pathname: '/g/[groupId]/households', params: { groupId } });
      },
    });
  };

  const existingName = (row: ImportRow) =>
    households.data?.find((h) => houseNumberKey(h.houseNo) === houseNumberKey(row.houseNo))?.name ?? '';

  return (
    <Screen
      title={t('household.pasteExcel')}
      back
      backTo={`/g/${groupId}/households`}
      footer={
        preview ? (
          <View className="flex-row gap-2">
            <Button className="flex-1" variant="secondary" label={t('paste.edit')} onPress={() => setPreview(false)} />
            <Button
              className="flex-1"
              label={t('paste.add', { count: toAdd })}
              disabled={good.length === 0}
              loading={importRows.isPending}
              onPress={submit}
            />
          </View>
        ) : (
          <Button label={t('paste.preview')} disabled={!text.trim()} onPress={() => setPreview(true)} />
        )
      }
    >
      {!preview ? (
        <FormField label={t('paste.label')} hint={t('paste.hint')}>
          <Input
            multiline
            value={text}
            onChangeText={setText}
            accessibilityLabel={t('paste.label')}
            placeholder={t('paste.example')}
            className="font-mono min-h-48 text-sm"
          />
        </FormField>
      ) : (
        <QueryState query={households}>
          {() => (
            <>
              <Card>
                <Text variant="subheading">{t('paste.summary', { good: good.length, bad: bad.length })}</Text>
                {conflicts.size > 0 ? (
                  <Text variant="muted">{t('paste.conflictHint', { count: conflicts.size })}</Text>
                ) : null}
              </Card>
              {bad.length > 0 ? (
                <Section title={t('paste.badTitle')}>
                  <Text variant="muted">{t('paste.badHint')}</Text>
                  {bad.map((row) => (
                    <View key={row.line} className="gap-1 rounded-lg border border-danger bg-surface p-3">
                      <Text className="font-medium">
                        {t('paste.line', { line: row.line, houseNo: row.houseNo || '?' })}
                      </Text>
                      <Text variant="muted" tone="danger">
                        {row.errors.map((code) => errorText(`import.${code}`)).join(', ')}
                      </Text>
                    </View>
                  ))}
                </Section>
              ) : null}
              <Section title={t('paste.goodTitle')}>
                {good.map((row) => (
                  <Card key={row.line} className="gap-2 p-3">
                    <View className="flex-row items-center gap-2">
                      <Text className="flex-1 font-medium">
                        {t('household.houseNo', { houseNo: row.houseNo })}
                        {row.name ? ` · ${row.name}` : ''}
                      </Text>
                      {conflicts.has(row.line) ? <Badge tone="warning" label={t('paste.sameNumber')} /> : null}
                    </View>
                    {row.phone ? <Text variant="muted">{formatPhone(row.phone)}</Text> : null}
                    {conflicts.has(row.line) ? (
                      <>
                        <Text variant="muted">{t('paste.existing', { name: existingName(row) || '—' })}</Text>
                        <ChoiceGroup
                          label={t('paste.sameNumber')}
                          value={choiceFor(row)}
                          onChange={(choice) => setChoices((prev) => ({ ...prev, [row.line]: choice }))}
                          options={[
                            { value: 'keepOld', label: t('paste.keepOld') },
                            { value: 'takeNew', label: t('paste.takeNew') },
                            { value: 'addBoth', label: t('paste.addBoth') },
                          ]}
                        />
                      </>
                    ) : null}
                  </Card>
                ))}
              </Section>
              {importRows.error ? (
                <Text tone="danger" role="alert">
                  {errorText(toAppError(importRows.error).key)}
                </Text>
              ) : null}
            </>
          )}
        </QueryState>
      )}
    </Screen>
  );
}
