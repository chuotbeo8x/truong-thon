import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { MoneyField, NumberInput } from '@/components/form';
import {
  Button,
  Card,
  EmptyState,
  HousePlate,
  Icon,
  ListGroup,
  QueryState,
  Screen,
  Section,
  Separator,
  Text,
  useToast,
} from '@/components/ui';
import { ChevronDown, ChevronUp, Gauge, TriangleAlert } from '@/components/ui/icons';
import {
  computeMeterBill,
  findAnomalousReadings,
  meterReadingsSchema,
  meterUnits,
  type MeterReadingsInput,
} from '@/core';
import type { Collection, HouseholdRow } from '@/data';
import { hasPendingMeterReadings, pendingBillPhotoCounts } from '@/data/outbox';
import {
  useAddCollectionBillPhoto,
  useCollection,
  useRemoveCollectionBillPhoto,
  useSaveMeterReadings,
} from '@/features/fund/fund';
import { ReceiptPhotoPicker } from '@/features/fund/receipt-photos';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { useOutbox } from '@/features/offline/offline';
import { useErrorText } from '@/hooks/use-error-text';
import { toAppError } from '@/lib/errors';
import { formatMoney } from '@/lib/format';
import { STORAGE_KEYS, storage } from '@/lib/storage';

/** This month's bill and every house's old and new meter readings, with the amounts worked out as they are typed. */
export default function ReadingsScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const { collectionId } = useLocalSearchParams<{ collectionId: string }>();
  const detail = useCollection(groupId, collectionId);
  const households = useHouseholds(groupId);
  const backTo = `/g/${groupId}/collection/${collectionId}`;

  return (
    <QueryState query={detail}>
      {(d) => (
        <QueryState query={households}>
          {(rows) =>
            d.collection.meter && !d.collection.lockedAt ? (
              <ReadingsForm collection={d.collection} households={rows} backTo={backTo} />
            ) : (
              <Screen title={t('meter.readings')} back backTo={backTo}>
                <EmptyState icon={Gauge} message={d.collection.meter ? t('meter.lockedHint') : t('meter.notFound')} />
              </Screen>
            )
          }
        </QueryState>
      )}
    </QueryState>
  );
}

function ReadingsForm({
  collection,
  households,
  backTo,
}: {
  collection: Collection;
  households: HouseholdRow[];
  backTo: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const errorText = useErrorText();
  const groupId = useGroupId();
  const outbox = useOutbox();
  const save = useSaveMeterReadings(groupId, collection.id);
  const addPhoto = useAddCollectionBillPhoto(groupId, collection.id);
  const removePhoto = useRemoveCollectionBillPhoto(groupId, collection.id);
  const [editPrev, setEditPrev] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const draftLoadedRef = useRef<string | null>(null);
  const meter = collection.meter!;
  const unit = meter.unit;
  const billPhotos = meter.billPhotos ?? [];
  const pendingPhotos = pendingBillPhotoCounts(outbox)[collection.id] ?? 0;
  const meterOffline = hasPendingMeterReadings(outbox, collection.id);
  const [showPhotos, setShowPhotos] = useState(() => billPhotos.length > 0 || pendingPhotos > 0);

  const defaultValues = useMemo<MeterReadingsInput>(() => {
    const byId = new Map(meter.readings.filter((r) => r.householdId).map((r) => [r.householdId!, r]));
    return {
      billAmount: meter.billAmount,
      otherBills: meter.otherBills,
      readings: households.map((h) => {
        const row = byId.get(h.id);
        return { householdId: h.id, houseNo: h.houseNo, prev: row?.prev ?? null, curr: row?.curr ?? null };
      }),
    };
  }, [meter, households]);
  const hasAnyPrev = defaultValues.readings.some((r) => r.prev !== null);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(meterReadingsSchema), mode: 'onBlur', defaultValues });
  const [billAmount, otherBills, readings] = useWatch({ control, name: ['billAmount', 'otherBills', 'readings'] });
  const normalizedReadings = useMemo(
    () =>
      (readings ?? []).map((r, i) => ({
        ...r,
        householdId: r.householdId ?? households[i]?.id ?? null,
        prev: r.prev ?? null,
        curr: r.curr ?? null,
      })),
    [households, readings],
  );

  // Restore unsaved readings draft from this device once per collection screen visit.
  useEffect(() => {
    if (draftLoadedRef.current === collection.id) return;
    draftLoadedRef.current = collection.id;
    let active = true;
    void storage.get<MeterReadingsInput>(STORAGE_KEYS.meterDraft(collection.id)).then((draft) => {
      if (!active || !draft) return;
      const byId = new Map(draft.readings.filter((r) => r.householdId).map((r) => [r.householdId!, r]));
      reset({
        billAmount: draft.billAmount ?? defaultValues.billAmount,
        otherBills: draft.otherBills ?? defaultValues.otherBills,
        readings: defaultValues.readings.map((row) => {
          const hit = row.householdId ? byId.get(row.householdId) : undefined;
          return hit ? { ...row, prev: hit.prev ?? row.prev, curr: hit.curr ?? row.curr } : row;
        }),
      });
      setDraftRestored(true);
    });
    return () => {
      active = false;
    };
  }, [collection.id, defaultValues, reset]);

  // Persist local draft while typing so switching apps or losing battery drops nothing.
  useEffect(() => {
    if (!isDirty) return;
    const timer = setTimeout(() => {
      void storage.set(STORAGE_KEYS.meterDraft(collection.id), {
        billAmount: billAmount ?? null,
        otherBills: otherBills ?? null,
        readings: normalizedReadings,
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [billAmount, collection.id, isDirty, normalizedReadings, otherBills]);

  const discardDraft = () => {
    setDraftRestored(false);
    reset(defaultValues);
    void storage.remove(STORAGE_KEYS.meterDraft(collection.id));
  };

  const bill = computeMeterBill({
    charges: meter.charges,
    billAmount: billAmount ?? null,
    otherBills: otherBills ?? null,
    readings: normalizedReadings,
  });
  const dueOf = new Map(bill.dues.map((d) => [d.householdId, d]));
  const spikes = findAnomalousReadings(normalizedReadings);

  const submit = handleSubmit((value) =>
    save.mutate(value, {
      onSuccess: (sent) => {
        void storage.remove(STORAGE_KEYS.meterDraft(collection.id));
        setDraftRestored(false);
        toast(sent ? t('meter.readingsSaved') : t('meter.readingsWaiting'));
        if (router.canGoBack()) router.back();
        else router.replace(backTo as never);
      },
    }),
  );

  const handlePhotosChange = (next: string[]) => {
    if (next.length > billPhotos.length) {
      const added = next[next.length - 1];
      if (!added) return;
      addPhoto.mutate(added, {
        onSuccess: (sent) => {
          if (!sent) toast(t('meter.billPhotosWaiting', { count: pendingPhotos + 1 }));
        },
      });
      return;
    }
    const removed = billPhotos.filter((photo) => !next.includes(photo));
    for (const url of removed) removePhoto.mutate(url);
  };

  const showOtherBills = meter.charges.length > 0 || otherBills != null || meter.otherBills != null;

  const summary: [string, string][] = [
    [t('meter.totalUnits'), `${bill.totalUnits} ${unit}`],
    [t('meter.unitPrice', { unit }), bill.unitPrice ? formatMoney(bill.unitPrice) : t('meter.noBill')],
    [t('meter.totalDue'), formatMoney(bill.totalDue)],
  ];
  if (bill.surplus !== null) summary.push([t('meter.surplus'), formatMoney(bill.surplus)]);

  return (
    <Screen
      title={t('meter.readings')}
      eyebrow={collection.name}
      back
      backTo={backTo}
      footer={<Button label={t('meter.saveReadings')} loading={save.isPending} onPress={() => void submit()} />}
    >
      {meterOffline ? (
        <Card className="border-warning/40 bg-warning/10">
          <Text variant="muted" tone="warning">
            {t('meter.readingsOfflineBanner')}
          </Text>
        </Card>
      ) : null}

      {draftRestored ? (
        <Card className="border-primary/30 bg-primary/5">
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="muted" className="flex-1">
              {t('meter.draftRestored')}
            </Text>
            <Button size="sm" variant="ghost" label={t('meter.discardDraft')} onPress={discardDraft} />
          </View>
        </Card>
      ) : null}

      <Section>
        <MoneyField
          control={control}
          name="billAmount"
          label={t('meter.billAmount')}
          hint={t('meter.billAmountHint', { unit })}
          optional
        />
        {showOtherBills ? (
          <MoneyField
            control={control}
            name="otherBills"
            label={t('meter.otherBills')}
            hint={t('meter.otherBillsHint')}
            optional
          />
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          icon={showPhotos ? ChevronUp : ChevronDown}
          label={t('meter.billPhotosToggle')}
          onPress={() => setShowPhotos((v) => !v)}
        />
        {showPhotos ? (
          <View className="gap-2">
            <ReceiptPhotoPicker
              label={t('meter.billPhotosTitle')}
              hint={t('meter.billPhotosHint')}
              value={billPhotos}
              onChange={handlePhotosChange}
            />
            {pendingPhotos > 0 ? (
              <Text variant="muted" tone="warning">
                {t('meter.billPhotosWaiting', { count: pendingPhotos })}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Section>

      <Card>
        {summary.map(([label, value]) => (
          <View key={label} className="flex-row items-baseline justify-between gap-3">
            <Text variant="muted" className="flex-1">
              {label}
            </Text>
            <Text className="font-semibold tabular-nums">{value}</Text>
          </View>
        ))}
      </Card>

      <Section title={t('meter.houses')}>
        <View className="flex-row items-center justify-between gap-2">
          <Text variant="muted" className="flex-1">
            {!editPrev && hasAnyPrev ? t('meter.housesHintLocked') : t('meter.housesHint')}
          </Text>
          {hasAnyPrev ? (
            <Button
              size="sm"
              variant="ghost"
              label={editPrev ? t('meter.lockPrev') : t('meter.editPrev')}
              onPress={() => setEditPrev((v) => !v)}
            />
          ) : null}
        </View>
        {spikes.size > 0 ? (
          <Card className="border-warning/40 bg-warning/10">
            <View className="flex-row items-start gap-3">
              <Icon as={TriangleAlert} size={18} tone="warning" />
              <View className="flex-1 gap-1">
                <Text className="font-semibold" tone="warning">
                  {t('meter.spikeWarningTitle')}
                </Text>
                <Text variant="muted">{t('meter.spikeWarningHint')}</Text>
              </View>
            </View>
          </Card>
        ) : null}
        <ListGroup>
          <View className="flex-row items-center gap-3 px-4 pt-3">
            <View className="flex-1" />
            <Text variant="caption" className="w-24 text-center">
              {t('meter.prev')}
            </Text>
            <Text variant="caption" className="w-24 text-center">
              {t('meter.curr')}
            </Text>
          </View>
          {households.map((h, index) => {
            const row = readings?.[index];
            const units = row ? meterUnits({ prev: row.prev ?? null, curr: row.curr ?? null }) : null;
            const below = row?.prev != null && row?.curr != null && row.curr < row.prev;
            const due = dueOf.get(h.id);
            const hasSpike = units !== null && spikes.has(h.id);
            const lockPrev = !editPrev && defaultValues.readings[index]?.prev !== null;
            const rowError = errors.readings?.[index]?.curr?.message ?? errors.readings?.[index]?.prev?.message;
            return (
              <Fragment key={h.id}>
                {index > 0 ? <Separator /> : null}
                <View className={hasSpike ? 'gap-1 bg-warning/10 px-4 py-3' : 'gap-1 px-4 py-3'}>
                  <View className="flex-row items-center gap-3">
                    <View className="flex-1 flex-row items-center gap-2">
                      <HousePlate houseNo={h.houseNo} size="sm" />
                      {h.name ? (
                        <Text variant="muted" numberOfLines={1} className="flex-1">
                          {h.name}
                        </Text>
                      ) : null}
                    </View>
                    <View className="w-24">
                      {lockPrev ? (
                        <View className="min-h-12 items-center justify-center rounded-md bg-background/70 px-2">
                          <Text variant="muted" className="font-medium tabular-nums">
                            {row?.prev ?? ''}
                          </Text>
                        </View>
                      ) : (
                        <NumberInput
                          control={control}
                          name={`readings.${index}.prev`}
                          accessibilityLabel={t('meter.prevOf', { houseNo: h.houseNo })}
                        />
                      )}
                    </View>
                    <View className="w-24">
                      <NumberInput
                        control={control}
                        name={`readings.${index}.curr`}
                        accessibilityLabel={t('meter.currOf', { houseNo: h.houseNo })}
                      />
                    </View>
                  </View>
                  {rowError || below ? (
                    <View className="gap-2">
                      <Text variant="muted" tone="danger" role="alert">
                        {rowError ? errorText(rowError) : t('meter.belowPrev')}
                      </Text>
                      {below ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          label={t('meter.meterReplaced')}
                          onPress={() => {
                            setEditPrev(true);
                            setValue(`readings.${index}.prev`, 0, { shouldDirty: true, shouldValidate: true });
                          }}
                        />
                      ) : null}
                    </View>
                  ) : hasSpike ? (
                    <Text variant="muted" tone="warning" className="tabular-nums">
                      {t('meter.spikeRow', { used: units, unit })}
                    </Text>
                  ) : units === 0 && due?.total === 0 ? (
                    <Text variant="muted" className="tabular-nums">
                      {t('meter.zeroDue', { unit })}
                    </Text>
                  ) : units !== null ? (
                    <Text variant="muted" className="tabular-nums">
                      {[t('meter.used', { used: units, unit }), due && bill.unitPrice ? formatMoney(due.total) : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  ) : (
                    <Text variant="caption">{t('meter.notRead')}</Text>
                  )}
                </View>
              </Fragment>
            );
          })}
        </ListGroup>
      </Section>
      {save.error ? (
        <Text tone="danger" role="alert">
          {errorText(toAppError(save.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
