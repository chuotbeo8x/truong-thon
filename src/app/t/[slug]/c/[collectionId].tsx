import { useLocalSearchParams } from 'expo-router';
import { CircleCheck, Copy, QrCode, TriangleAlert } from '@/components/ui/icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Badge, Button, Card, Icon, QueryState, Screen, Section, Text, useToast } from '@/components/ui';
import {
  buildTransferNote,
  buildVietQrPayload,
  computeMeterBill,
  findBank,
  houseNumberKey,
  meterDueFor,
  meterUnits,
} from '@/core';
import { IS_DEMO, type PublicCollection, type PublicGroup } from '@/data';
import { ReceiptPhotos } from '@/features/fund/receipt-photos';
import { CollectionLineText } from '@/features/public/collection-line-text';
import { DemoBanner } from '@/features/public/demo-banner';
import { HousePicker } from '@/features/public/house-picker';
import { usePublicCollection, usePublicHouses, usePublicPage, useRememberedHouse } from '@/features/public/public';
import { copyText } from '@/lib/clipboard';
import { formatMoney } from '@/lib/format';
import { QR_COLORS } from '@/lib/theme';

/** How to pay one collection: a QR code with this house's transfer note, and who has paid so far. */
export default function PublicCollectionScreen() {
  const { t } = useTranslation();
  const { slug, collectionId } = useLocalSearchParams<{ slug: string; collectionId: string }>();
  const page = usePublicPage(slug);
  const collection = usePublicCollection(slug, collectionId);
  return (
    <Screen title={t('public.payTitle')} back backTo={`/t/${slug}`}>
      <QueryState query={page}>
        {(p) => <QueryState query={collection}>{(c) => <CollectionBody group={p.group} collection={c} />}</QueryState>}
      </QueryState>
    </Screen>
  );
}

function CollectionBody({ group, collection }: { group: PublicGroup; collection: PublicCollection }) {
  const { t } = useTranslation();
  return (
    <>
      <DemoBanner />
      <View className="gap-1">
        <Text variant="title">{collection.name}</Text>
        <CollectionLineText collection={collection} />
      </View>
      {collection.lockedAt ? (
        <Badge tone="neutral" label={t('collection.locked')} />
      ) : (
        <TransferBox group={group} collection={collection} />
      )}
      {collection.meter?.billPhotos?.length ? (
        <Section title={t('public.billPhotos')}>
          <ReceiptPhotos photos={collection.meter.billPhotos} />
        </Section>
      ) : null}
      {collection.meter && collection.showAmounts ? <MeterTable collection={collection} /> : null}
      <Section title={t('public.whoPaid', { count: collection.contributions.length })}>
        {collection.contributions.length === 0 ? (
          <Text variant="muted">{t('collection.nonePaid')}</Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {collection.contributions.map((c, index) => (
              <View key={`${c.houseNo}-${index}`} className="rounded-md border border-border px-3 py-2">
                <Text className="font-semibold">{c.houseNo}</Text>
                {c.amount !== null ? <Text variant="caption">{formatMoney(c.amount)}</Text> : null}
                {c.edited ? (
                  <Text variant="caption" tone="warning">
                    {t('public.editedShort')}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        )}
        <Text variant="muted">{t('collection.collectedAmount', { amount: formatMoney(collection.collected) })}</Text>
      </Section>
    </>
  );
}

function TransferBox({ group, collection }: { group: PublicGroup; collection: PublicCollection }) {
  const { t } = useTranslation();
  const toast = useToast();
  const remembered = useRememberedHouse(group.slug);
  const houses = usePublicHouses(group.slug);
  const [picked, setPicked] = useState<string | null>(null);
  const [showQrAnyway, setShowQrAnyway] = useState(false);

  if (!group.bankBin || !group.accountNo) {
    return (
      <Section title={t('public.payByTransfer')}>
        <Text variant="muted">{t('public.noBankAccount')}</Text>
      </Section>
    );
  }
  const householdId = picked ?? remembered.householdId;
  const house = houses.data?.find((h) => h.id === householdId);
  const paidEntry = house
    ? collection.contributions.find((c) => houseNumberKey(c.houseNo) === houseNumberKey(house.houseNo))
    : undefined;
  const meterDue = collection.meter && house ? meterDueFor(computeMeterBill(collection.meter), house.id) : null;
  const amount = collection.meter
    ? (meterDue ?? undefined)
    : collection.kind === 'fixed'
      ? (collection.fixedAmount ?? undefined)
      : undefined;
  const note = house ? buildTransferNote(group.code, house.houseNo) : null;
  const bank = findBank(group.bankBin);
  const copy = async (value: string) => {
    if (await copyText(value)) toast(t('actions.copied'));
  };

  return (
    <Section title={t('public.payByTransfer')}>
      <HousePicker
        slug={group.slug}
        value={householdId}
        onChange={(h) => {
          setPicked(h.id);
          setShowQrAnyway(false);
          remembered.remember(h.id);
        }}
      />
      {paidEntry && house ? (
        <Card className="border-success/40 bg-success/10">
          <View className="flex-row items-start gap-3">
            <Icon as={CircleCheck} tone="success" size={22} />
            <View className="flex-1 gap-1">
              <Text variant="subheading" tone="success">
                {t('public.alreadyPaidTitle', { houseNo: house.houseNo })}
              </Text>
              <Text variant="muted">
                {paidEntry.amount !== null
                  ? t('public.alreadyPaidAmount', { amount: formatMoney(paidEntry.amount) })
                  : t('public.alreadyPaidNoAmount')}
              </Text>
            </View>
          </View>
          <Button
            size="sm"
            variant="secondary"
            icon={QrCode}
            label={showQrAnyway ? t('public.hideQr') : t('public.showQrAnyway')}
            onPress={() => setShowQrAnyway((v) => !v)}
          />
        </Card>
      ) : null}
      {note && (!paidEntry || showQrAnyway) ? (
        <Card>
          {IS_DEMO ? (
            <View className="flex-row items-center gap-2">
              <Icon as={TriangleAlert} size={20} tone="danger" />
              <Text tone="danger" className="flex-1 font-semibold">
                {t('demo.qrWarning')}
              </Text>
            </View>
          ) : null}
          <View
            className="items-center self-center rounded-lg p-4"
            style={{ backgroundColor: QR_COLORS.background }}
            accessibilityRole="image"
            accessibilityLabel={t('public.qrLabel')}
          >
            <QRCode
              value={buildVietQrPayload({ bankBin: group.bankBin, accountNo: group.accountNo, amount, note })}
              size={220}
              color={QR_COLORS.code}
              backgroundColor={QR_COLORS.background}
              ecl="M"
            />
          </View>
          <Text variant="muted" className="text-center">
            {t('public.qrHint')}
          </Text>
          <View className="gap-2">
            <Row label={t('groupForm.bank')} value={bank?.shortName ?? group.bankBin} />
            <Row label={t('groupForm.accountNo')} value={group.accountNo} />
            <Row label={t('groupForm.accountName')} value={group.accountName} />
            <Row label={t('collection.amount')} value={amount ? formatMoney(amount) : t('public.anyAmount')} />
            <Row label={t('public.note')} value={note} />
          </View>
          <View className="flex-row flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={Copy}
              label={t('public.copyAccount')}
              onPress={() => void copy(group.accountNo)}
            />
            {amount ? (
              <Button
                size="sm"
                variant="secondary"
                icon={Copy}
                label={t('public.copyAmount')}
                onPress={() => void copy(String(amount))}
              />
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              icon={Copy}
              label={t('public.copyNote')}
              onPress={() => void copy(note)}
            />
          </View>
          <Text variant="muted">{t('public.afterQr')}</Text>
        </Card>
      ) : !note ? (
        <Text variant="muted">{t('public.pickHouseForQr')}</Text>
      ) : null}
    </Section>
  );
}

/** Every house's readings and what it owes, like the sheet put up by the stairs. */
function MeterTable({ collection }: { collection: PublicCollection }) {
  const { t } = useTranslation();
  const meter = collection.meter!;
  const keyOf = (r: { householdId: string | null; houseNo: string }) => r.householdId ?? `left:${r.houseNo}`;
  const bill = computeMeterBill(meter);
  const dueOf = new Map(bill.dues.map((d) => [keyOf(d), d.total]));
  const rows = meter.readings.filter((r) => r.prev !== null || r.curr !== null);
  const cells = (values: (string | number)[], header = false) =>
    values.map((value, index) => (
      <Text
        key={index}
        variant={header ? 'caption' : undefined}
        className={index === 0 ? 'w-14 font-semibold' : 'flex-1 text-right tabular-nums'}
      >
        {value}
      </Text>
    ));
  if (rows.length === 0) return null;
  return (
    <Section title={t('meter.houses')}>
      <Card className="gap-2">
        <View className="flex-row gap-2">
          {cells(
            [t('meter.colHouse'), t('meter.colPrev'), t('meter.colCurr'), t('meter.colUsed'), t('meter.colDue')],
            true,
          )}
        </View>
        {rows.map((r, index) => {
          const used = meterUnits(r);
          const due = dueOf.get(keyOf(r));
          return (
            <View
              key={`${r.householdId ?? 'left'}-${r.houseNo}-${index}`}
              className="flex-row gap-2 border-t border-border pt-2"
            >
              {cells([
                r.houseNo,
                r.prev ?? '',
                r.curr ?? '',
                used ?? '',
                due !== undefined && bill.unitPrice ? formatMoney(due) : '',
              ])}
            </View>
          );
        })}
        {bill.unitPrice ? (
          <Text variant="muted">
            {t('meter.unitPriceLine', { unit: meter.unit, price: formatMoney(bill.unitPrice) })}
          </Text>
        ) : null}
      </Card>
    </Section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row flex-wrap justify-between gap-2">
      <Text variant="muted">{label}</Text>
      <Text selectable className="font-semibold">
        {value}
      </Text>
    </View>
  );
}
