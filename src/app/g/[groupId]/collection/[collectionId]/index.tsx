import { router, useLocalSearchParams } from 'expo-router';
import { CheckCheck, Gauge, Lock } from '@/components/ui/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Card,
  ChoiceGroup,
  EmptyState,
  Icon,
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
import { can, householdStatuses, meterDueFor, type MeterBill } from '@/core';
import type { CollectionDetail, HouseholdRow, Payment } from '@/data';
import { useCollectionLine } from '@/features/fund/collection-line';
import { cumulativeSurplus, meterBillOf, owingHouseholds } from '@/features/fund/meter';
import {
  useCollection,
  useCollections,
  useLockCollection,
  useRecordPayment,
  useRemovePayment,
  useSetExempt,
} from '@/features/fund/fund';
import { PaymentSheet, recordedText } from '@/features/fund/payment-sheet';
import { ShareButton } from '@/features/share/share-button';
import { collectionPageUrl } from '@/lib/links';
import { useGroup } from '@/features/groups/groups';
import { useGroupId } from '@/features/groups/use-group-id';
import { useHouseholds } from '@/features/households/households';
import { formatDate, formatMoney, formatTime } from '@/lib/format';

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
  const line = useCollectionLine();
  const { collection, payments, exemptIds } = detail;
  const collections = useCollections(groupId);
  const bill = useMemo(() => meterBillOf(collection), [collection]);
  const owing = useMemo(() => owingHouseholds(collection, households), [collection, households]);
  const dueOf = (householdId: string) => (bill ? meterDueFor(bill, householdId) : null);
  const lock = useLockCollection(groupId, collection.id);
  const remove = useRemovePayment(groupId, collection.id);
  const record = useRecordPayment(groupId, collection.id);
  const exempt = useSetExempt(groupId, collection.id);
  const [filter, setFilter] = useState<Filter>('unpaid');
  const [paying, setPaying] = useState<HouseholdRow | null>(null);
  const [viewing, setViewing] = useState<{ household: HouseholdRow | null; payment: Payment } | null>(null);
  const [editing, setEditing] = useState<{ household: HouseholdRow | null; payment: Payment } | null>(null);
  const role = group.data?.role ?? null;
  const locked = !!collection.lockedAt;
  const mayRecord = can(role, 'payment.record') && !locked;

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
      {bill && collection.meter ? (
        <MeterSummary
          bill={bill}
          unit={collection.meter.unit}
          surplusTotal={cumulativeSurplus(collection, collections.data ?? [collection])}
          notRead={households.length - owing.length}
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
        {filter === 'unpaid' ? (
          status.unpaid.length === 0 ? (
            <EmptyState icon={CheckCheck} kind="income" message={t('collection.allPaid')} />
          ) : (
            <Rows>
              {status.unpaid.map((h) => (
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
          status.paid.length + status.left.length === 0 ? (
            <EmptyState message={t('collection.nonePaid')} />
          ) : (
            <Rows>
              {[
                ...status.paid.map(({ household, payment }) => (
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
                ...status.left.map((payment) => (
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
          status.exempt.length === 0 ? (
            <EmptyState message={t('collection.noneExempt')} />
          ) : (
            <Rows>
              {status.exempt.map((h) => (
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
    </>
  );
}

/** Units, price and what the group keeps, for a collection by meter reading. */
function MeterSummary({
  bill,
  unit,
  surplusTotal,
  notRead,
  onRead,
}: {
  bill: MeterBill;
  unit: string;
  surplusTotal: number | null;
  notRead: number;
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
