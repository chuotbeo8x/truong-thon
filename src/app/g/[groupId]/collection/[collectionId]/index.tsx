import { router, useLocalSearchParams } from 'expo-router';
import { CheckCheck, Copy, Gauge, Lock, Search } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Card,
  ChoiceGroup,
  EmptyState,
  Icon,
  Input,
  ListGroup,
  ListItem,
  Progress,
  QueryState,
  Screen,
  Section,
  Separator,
  Sheet,
  Text,
  useToast,
} from '@/components/ui';
import {
  can,
  houseNumberKey,
  householdStatuses,
  meterDueFor,
  meterReadHouseholdIds,
  removeVietnameseMarks,
  unpaidHouseNumbers,
  type MeterBill,
} from '@/core';
import type { CollectionDetail, HouseholdRow, Payment } from '@/data';
import { hasPendingMeterReadings, pendingBillPhotoCounts } from '@/data/outbox';
import { useCollectionLine } from '@/features/fund/collection-line';
import { cumulativeSurplus, meterBillOf, owingHouseholds } from '@/features/fund/meter';
import {
  useCollection,
  useCollections,
  useDeleteCollection,
  useLockCollection,
  useRecordPayment,
  useRemovePayment,
  useSetExempt,
} from '@/features/fund/fund';
import { PaymentSheet, recordedText } from '@/features/fund/payment-sheet';
import { ReceiptPhotos } from '@/features/fund/receipt-photos';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { useOutbox } from '@/features/offline/offline';
import { ShareButton } from '@/features/share/share-button';
import { copyText } from '@/lib/clipboard';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { collectionPageUrl } from '@/lib/links';

type Filter = 'unpaid' | 'paid' | 'exempt';

export default function CollectionScreen() {
  const { t } = useTranslation();
  const groupId = useGroupId();
  const { collectionId } = useLocalSearchParams<{ collectionId: string }>();
  const detail = useCollection(groupId, collectionId);
  const households = useHouseholds(groupId);

  return (
    <Screen title={detail.data?.collection.name ?? t('tabs.fund')} back backTo={`/g/${groupId}/fund`}>
      <QueryState query={detail}>
        {(d) => <QueryState query={households}>{(rows) => <CollectionBody detail={d} households={rows} />}</QueryState>}
      </QueryState>
    </Screen>
  );
}

function CollectionBody({ detail, households }: { detail: CollectionDetail; households: HouseholdRow[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const groupId = useGroupId();
  const group = useGroup(groupId);
  const outbox = useOutbox();
  const line = useCollectionLine();
  const { collection, payments, exemptIds } = detail;
  const collections = useCollections(groupId);
  const meterOffline = hasPendingMeterReadings(outbox, collection.id);
  const pendingPhotos = pendingBillPhotoCounts(outbox)[collection.id] ?? 0;
  const bill = useMemo(() => meterBillOf(collection), [collection]);
  const owing = useMemo(() => owingHouseholds(collection, households), [collection, households]);
  const dueOf = (householdId: string) => (bill ? meterDueFor(bill, householdId) : null);
  const lock = useLockCollection(groupId, collection.id);
  const remove = useRemovePayment(groupId, collection.id);
  const removeCollection = useDeleteCollection(groupId);
  const record = useRecordPayment(groupId, collection.id);
  const exempt = useSetExempt(groupId, collection.id);
  const [filter, setFilter] = useState<Filter>('unpaid');
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [paying, setPaying] = useState<HouseholdRow | null>(null);
  const [viewing, setViewing] = useState<{ household: HouseholdRow | null; payment: Payment } | null>(null);
  const [editing, setEditing] = useState<{ household: HouseholdRow | null; payment: Payment } | null>(null);
  const role = group.data?.role ?? null;
  const locked = !!collection.lockedAt;
  const mayRecord = can(role, 'payment.record') && !locked;

  const readCount = useMemo(
    () =>
      collection.meter
        ? meterReadHouseholdIds(collection.meter, new Set(households.map((h) => h.id))).size
        : households.length,
    [collection.meter, households],
  );

  const status = useMemo(() => {
    const byId = new Map(households.map((h) => [h.id, h]));
    const split = householdStatuses(
      owing,
      new Set(payments.map((p) => p.householdId).filter((id): id is string => !!id)),
      new Set(exemptIds),
    );
    const payment = new Map(payments.filter((p) => p.householdId).map((p) => [p.householdId!, p]));
    return {
      unpaid: split.unpaid.map((h) => byId.get(h.id)!),
      paid: split.paid.map((h) => ({ household: byId.get(h.id)!, payment: payment.get(h.id)! })),
      exempt: split.exempt.map((h) => byId.get(h.id)!),
      left: payments.filter((p) => !p.householdId),
    };
  }, [households, owing, payments, exemptIds]);

  const shown = useMemo(() => {
    const needle = removeVietnameseMarks(search.trim()).toLowerCase();
    if (!needle) return status;
    const key = houseNumberKey(needle);
    const matches = (houseNo: string, name?: string | null) =>
      houseNumberKey(houseNo).includes(key) || (!!name && removeVietnameseMarks(name).toLowerCase().includes(needle));
    return {
      unpaid: status.unpaid.filter((h) => matches(h.houseNo, h.name)),
      paid: status.paid.filter(({ household }) => matches(household.houseNo, household.name)),
      exempt: status.exempt.filter((h) => matches(h.houseNo, h.name)),
      left: status.left.filter((p) => matches(p.houseNo)),
    };
  }, [status, search]);

  const collected = payments.reduce((sum, p) => sum + p.amount, 0);
  const due = owing.length - status.exempt.length;
  const methodLabel = (p: Payment) => (p.method === 'cash' ? t('collection.cash') : t('collection.transfer'));

  const undoPayment = (household: HouseholdRow | null, payment: Payment) =>
    remove.mutate(payment.id, {
      onSuccess: () => {
        setViewing(null);
        toast(t('collection.removed', { houseNo: payment.houseNo }), {
          action: household
            ? {
                label: t('actions.undo'),
                onPress: () =>
                  record.mutate({
                    householdId: household.id,
                    houseNo: household.houseNo,
                    input: { amount: payment.amount, method: payment.method, paidOn: payment.paidOn },
                  }),
              }
            : undefined,
        });
      },
    });

  const toggleLock = () =>
    lock.mutate(!locked, {
      onSuccess: () => toast(locked ? t('collection.unlockedToast') : t('collection.lockedToast')),
    });

  return (
    <>
      <Text variant="muted">{line(collection)}</Text>
      {locked ? (
        <Card className="flex-row items-center gap-3">
          <Icon as={Lock} tone="muted" size={20} />
          <Text className="flex-1">{t('collection.lockedHint')}</Text>
        </Card>
      ) : null}
      <Card>
        <Text variant="money">{t('collection.collectedAmount', { amount: formatMoney(collected) })}</Text>
        <Text>{t('collection.paidCount', { paid: status.paid.length, total: due })}</Text>
        <Progress value={status.paid.length} max={due} />
        {status.exempt.length > 0 ? (
          <Text variant="muted">{t('collection.exemptCount', { count: status.exempt.length })}</Text>
        ) : null}
      </Card>
      {meterOffline ? (
        <Card className="border-warning/40 bg-warning/10">
          <Text variant="muted" tone="warning">
            {t('meter.readingsOfflineBanner')}
          </Text>
        </Card>
      ) : null}
      {bill && collection.meter ? (
        <MeterSummary
          bill={bill}
          unit={collection.meter.unit}
          surplusTotal={cumulativeSurplus(collection, collections.data ?? [collection])}
          notRead={households.length - readCount}
          billPhotos={collection.meter.billPhotos ?? []}
          pendingPhotos={pendingPhotos}
          onRead={
            can(role, 'meter.read') && !locked
              ? () =>
                  router.push({
                    pathname: '/g/[groupId]/collection/[collectionId]/readings',
                    params: { groupId, collectionId: collection.id },
                  })
              : undefined
          }
        />
      ) : null}

      <Section>
        <ChoiceGroup
          label={t('collection.filter')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'unpaid', label: t('collection.unpaidTab', { count: status.unpaid.length }) },
            { value: 'paid', label: t('collection.paidTab', { count: status.paid.length + status.left.length }) },
            { value: 'exempt', label: t('collection.exemptTab', { count: status.exempt.length }) },
          ]}
        />
        <View className="relative justify-center">
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder={t('collection.searchHouse')}
            accessibilityLabel={t('collection.searchHouse')}
            returnKeyType="search"
            clearButtonMode="while-editing"
            className="rounded-xl pl-10 shadow-card"
          />
          <View pointerEvents="none" className="absolute left-3">
            <Icon as={Search} size={18} tone="muted" />
          </View>
        </View>
        {filter === 'unpaid' ? (
          shown.unpaid.length === 0 ? (
            search.trim() ? (
              <EmptyState message={t('household.noMatch')} />
            ) : (
              <EmptyState icon={CheckCheck} kind="income" message={t('collection.allPaid')} />
            )
          ) : (
            <Rows>
              {shown.unpaid.map((h) => (
                <ListItem
                  key={h.id}
                  house={h.houseNo}
                  title={h.name || t('household.houseNo', { houseNo: h.houseNo })}
                  subtitle={dueOf(h.id) !== null ? t('meter.due', { amount: formatMoney(dueOf(h.id)!) }) : undefined}
                  onPress={mayRecord ? () => setPaying(h) : undefined}
                />
              ))}
            </Rows>
          )
        ) : null}
        {filter === 'paid' ? (
          shown.paid.length + shown.left.length === 0 ? (
            <EmptyState message={search.trim() ? t('household.noMatch') : t('collection.nonePaid')} />
          ) : (
            <Rows>
              {[
                ...shown.paid.map(({ household, payment }) => (
                  <ListItem
                    key={payment.id}
                    house={household.houseNo}
                    title={household.name || t('household.houseNo', { houseNo: household.houseNo })}
                    subtitle={[
                      methodLabel(payment),
                      formatDate(payment.paidOn),
                      payment.edits.length > 0 ? t('public.editedShort') : null,
                      payment.pending ? t('offline.notSent') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    right={<Text className="font-semibold">{formatMoney(payment.amount)}</Text>}
                    onPress={() => setViewing({ household, payment })}
                  />
                )),
                ...shown.left.map((payment) => (
                  <ListItem
                    key={payment.id}
                    house={payment.houseNo}
                    title={t('public.householdLeft')}
                    right={<Text className="font-semibold">{formatMoney(payment.amount)}</Text>}
                    onPress={() => setViewing({ household: null, payment })}
                  />
                )),
              ]}
            </Rows>
          )
        ) : null}
        {filter === 'exempt' ? (
          shown.exempt.length === 0 ? (
            <EmptyState message={search.trim() ? t('household.noMatch') : t('collection.noneExempt')} />
          ) : (
            <Rows>
              {shown.exempt.map((h) => (
                <ListItem
                  key={h.id}
                  house={h.houseNo}
                  title={h.name || t('household.houseNo', { houseNo: h.houseNo })}
                  right={
                    mayRecord ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        label={t('collection.collectAgain')}
                        onPress={() => exempt.mutate({ householdId: h.id, exempt: false })}
                      />
                    ) : null
                  }
                />
              ))}
            </Rows>
          )
        ) : null}
      </Section>

      <View className="gap-2">
        {group.data ? (
          <ShareButton url={collectionPageUrl(group.data.slug, collection.id)} text={collection.name} />
        ) : null}
        {group.data && status.unpaid.length > 0 ? (
          <Button
            variant="secondary"
            icon={Copy}
            label={t('collection.copyUnpaid', { count: status.unpaid.length })}
            onPress={() => {
              const body = t('collection.unpaidReminderBody', {
                group: group.data!.name,
                collection: collection.name,
                count: status.unpaid.length,
                houses: unpaidHouseNumbers(status.unpaid).join(', '),
                url: collectionPageUrl(group.data!.slug, collection.id),
              });
              void copyText(body).then((ok) => {
                if (ok) toast(t('collection.copiedUnpaid'));
              });
            }}
          />
        ) : null}
        <Button
          variant="secondary"
          label={t('collection.showQr')}
          onPress={() =>
            group.data &&
            router.push({
              pathname: '/t/[slug]/c/[collectionId]',
              params: { slug: group.data.slug, collectionId: collection.id },
            })
          }
        />
        {can(role, locked ? 'collection.unlock' : 'collection.lock') ? (
          <Button
            variant="ghost"
            label={locked ? t('collection.unlock') : t('collection.lock')}
            loading={lock.isPending}
            onPress={toggleLock}
          />
        ) : null}
        {can(role, 'collection.delete') && !locked ? (
          <Button variant="ghost" label={t('collection.delete')} onPress={() => setConfirmDelete(true)} />
        ) : null}
      </View>

      {paying ? (
        <PaymentSheet
          collection={collection}
          household={paying}
          defaultAmount={dueOf(paying.id)}
          onClose={() => setPaying(null)}
        />
      ) : null}
      {editing ? (
        <PaymentSheet
          collection={collection}
          household={editing.household ?? { id: '', houseNo: editing.payment.houseNo, name: '' }}
          payment={editing.payment}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <Sheet
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing ? t('household.houseNo', { houseNo: viewing.payment.houseNo }) : ''}
      >
        {viewing ? (
          <>
            <Text variant="money">{formatMoney(viewing.payment.amount)}</Text>
            <Text>{[methodLabel(viewing.payment), formatDate(viewing.payment.paidOn)].join(' · ')}</Text>
            {viewing.payment.pending ? null : <Text variant="muted">{recordedText(t, viewing.payment)}</Text>}
            {viewing.payment.edits.length > 0 ? (
              <View className="gap-1 rounded-lg bg-warning/10 p-3">
                <Text className="font-semibold">{t('collection.editHistory')}</Text>
                {viewing.payment.edits.map((edit) => (
                  <Text key={edit.at} variant="muted">
                    {t('collection.editLine', {
                      from: formatMoney(edit.fromAmount),
                      to: formatMoney(edit.toAmount),
                      by: edit.by,
                      time: formatTime(edit.at),
                      date: formatDate(edit.at),
                    })}
                  </Text>
                ))}
              </View>
            ) : null}
            {viewing.payment.pending ? (
              <Text variant="muted" tone="warning">
                {t('offline.notSentHint')}
              </Text>
            ) : mayRecord ? (
              <View className="gap-2">
                <Button
                  variant="secondary"
                  label={t('collection.editPayment')}
                  onPress={() => {
                    setEditing(viewing);
                    setViewing(null);
                  }}
                />
                <Button
                  variant="ghost"
                  label={t('collection.removePayment')}
                  loading={remove.isPending}
                  onPress={() => undoPayment(viewing.household, viewing.payment)}
                />
              </View>
            ) : null}
          </>
        ) : null}
      </Sheet>
      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t('collection.deleteTitle')}>
        <Text variant="muted">{t('collection.deleteBody')}</Text>
        <View className="flex-row gap-2">
          <Button
            className="flex-1"
            variant="secondary"
            label={t('actions.cancel')}
            onPress={() => setConfirmDelete(false)}
          />
          <Button
            className="flex-1"
            variant="destructive"
            label={t('collection.deleteForever')}
            loading={removeCollection.isPending}
            onPress={() =>
              removeCollection.mutate(collection.id, {
                onSuccess: () => {
                  setConfirmDelete(false);
                  toast(t('collection.deleted'));
                  router.replace({ pathname: '/g/[groupId]/fund', params: { groupId } });
                },
              })
            }
          />
        </View>
      </Sheet>
    </>
  );
}

/** Units, price and what the group keeps, for a collection by meter reading. */
function MeterSummary({
  bill,
  unit,
  surplusTotal,
  notRead,
  billPhotos = [],
  pendingPhotos = 0,
  onRead,
}: {
  bill: MeterBill;
  unit: string;
  surplusTotal: number | null;
  notRead: number;
  billPhotos?: string[];
  pendingPhotos?: number;
  onRead?: () => void;
}) {
  const { t } = useTranslation();
  const rows: [string, string][] = [
    [t('meter.totalUnits'), `${bill.totalUnits} ${unit}`],
    [t('meter.unitPrice', { unit }), bill.unitPrice ? formatMoney(bill.unitPrice) : t('meter.noBill')],
    [t('meter.totalDue'), formatMoney(bill.totalDue)],
  ];
  if (bill.surplus !== null) rows.push([t('meter.surplus'), formatMoney(bill.surplus)]);
  if (surplusTotal !== null) rows.push([t('meter.surplusTotal'), formatMoney(surplusTotal)]);
  return (
    <Card>
      <View className="flex-row items-center gap-2">
        <Icon as={Gauge} tone="muted" size={20} />
        <Text variant="subheading" className="flex-1">
          {t('collection.meter')}
        </Text>
      </View>
      {rows.map(([label, value]) => (
        <View key={label} className="flex-row items-baseline justify-between gap-3">
          <Text variant="muted" className="flex-1">
            {label}
          </Text>
          <Text className="font-semibold tabular-nums">{value}</Text>
        </View>
      ))}
      {billPhotos.length > 0 ? <ReceiptPhotos photos={billPhotos} /> : null}
      {pendingPhotos > 0 ? (
        <Text variant="muted" tone="warning">
          {t('meter.billPhotosWaiting', { count: pendingPhotos })}
        </Text>
      ) : null}
      {notRead > 0 ? (
        <Text variant="muted" tone="warning">
          {t('meter.notReadCount', { n: notRead })}
        </Text>
      ) : null}
      {onRead ? <Button variant="secondary" label={t('meter.readings')} onPress={onRead} /> : null}
    </Card>
  );
}

function Rows({ children }: { children: React.ReactNode[] }) {
  return (
    <ListGroup>
      {children.map((child, index) => (
        <View key={index}>
          {index > 0 ? <Separator /> : null}
          {child}
        </View>
      ))}
    </ListGroup>
  );
}
