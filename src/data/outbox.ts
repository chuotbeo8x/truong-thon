import type { MeterReadingsInput, PaymentInput } from '@/core';
import { isPermanentOutboxError } from '@/lib/errors';

import type { CollectionDetail, NoticeDetail } from './types';

/** A change made while the phone had no network, kept until it can be sent. */
export type OutboxItem =
  | {
      kind: 'payment';
      clientId: string;
      groupId: string;
      collectionId: string;
      householdId: string;
      houseNo: string;
      input: PaymentInput;
      at: string;
    }
  | {
      kind: 'exempt';
      clientId: string;
      groupId: string;
      collectionId: string;
      householdId: string;
      exempt: boolean;
      at: string;
    }
  | {
      kind: 'told';
      clientId: string;
      groupId: string;
      noticeId: string;
      householdId: string;
      told: boolean;
      at: string;
    }
  | {
      /** A receipt photo for an expense already saved; the photo itself waits on the phone. */
      kind: 'photo';
      clientId: string;
      groupId: string;
      expenseId: string;
      dataUrl: string;
      at: string;
    }
  | {
      /** Meter readings & bill saved while offline. */
      kind: 'meterReadings';
      clientId: string;
      groupId: string;
      collectionId: string;
      input: MeterReadingsInput;
      at: string;
    }
  | {
      /** Utility bill photo for a meter collection waiting on the phone. */
      kind: 'billPhoto';
      clientId: string;
      groupId: string;
      collectionId: string;
      dataUrl: string;
      at: string;
    };

/**
 * True when `b` supersedes `a` for the same target (including payment vs exempt conflicts).
 * Photos are never replaced.
 */
function sameTarget(a: OutboxItem, b: OutboxItem): boolean {
  if (a.kind === 'photo' || b.kind === 'photo' || a.kind === 'billPhoto' || b.kind === 'billPhoto') {
    return a.clientId === b.clientId;
  }
  if ((a.kind === 'payment' || a.kind === 'exempt') && (b.kind === 'payment' || b.kind === 'exempt')) {
    return a.collectionId === b.collectionId && a.householdId === b.householdId;
  }
  if (a.kind === 'told' && b.kind === 'told') {
    return a.noticeId === b.noticeId && a.householdId === b.householdId;
  }
  if (a.kind === 'meterReadings' && b.kind === 'meterReadings') {
    return a.collectionId === b.collectionId;
  }
  return false;
}

export type OutboxStore = {
  get: () => Promise<OutboxItem[] | null>;
  set: (items: OutboxItem[]) => Promise<void>;
};

export type FlushResult = { sent: number; refused: number; left: number };

/**
 * Changes waiting for the network. They are kept on the phone, shown on screen as "chưa gửi",
 * and sent in order once the network is back. Each one carries a clientId, so sending it twice
 * records it once.
 */
export function createOutbox(store: OutboxStore) {
  let items: OutboxItem[] = [];
  let loaded: Promise<void> | null = null;
  let flushing: Promise<FlushResult> | null = null;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((fn) => fn());
  const save = async (next: OutboxItem[]) => {
    items = next;
    emit();
    await store.set(items);
  };

  return {
    load(): Promise<void> {
      loaded ??= store.get().then((saved) => {
        items = [...(saved ?? []), ...items];
        emit();
      });
      return loaded;
    },
    items(): OutboxItem[] {
      return items;
    },
    subscribe(fn: () => void): () => void {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async add(item: OutboxItem): Promise<void> {
      await this.load();
      // A newer change to the same household/collection replaces an older one that hasn't gone yet.
      await save([...items.filter((x) => !sameTarget(x, item)), item]);
    },
    async clear(): Promise<void> {
      await this.load();
      await save([]);
    },
    /**
     * Sends waiting changes in order. Stops on transient errors (network, expired session, 502/503,
     * unknown) so nothing is lost; drops an item only when the group definitively rejected it.
     */
    flush(send: (item: OutboxItem) => Promise<void>): Promise<FlushResult> {
      flushing ??= (async () => {
        await this.load();
        let sent = 0;
        let refused = 0;
        while (items.length > 0) {
          const [first] = items;
          try {
            await send(first);
            sent += 1;
          } catch (error) {
            if (!isPermanentOutboxError(error)) break;
            refused += 1;
          }
          await save(items.filter((x) => x !== first));
        }
        return { sent, refused, left: items.length };
      })().finally(() => {
        flushing = null;
      });
      return flushing;
    },
  };
}

export type Outbox = ReturnType<typeof createOutbox>;

/** The collection as this phone sees it: what the group has, plus changes not sent yet. */
export function withPendingCollection(detail: CollectionDetail, pending: OutboxItem[]): CollectionDetail {
  let { collection, payments, exemptIds } = detail;
  for (const item of pending) {
    if (item.kind === 'payment' && item.collectionId === collection.id) {
      if (payments.some((p) => p.householdId === item.householdId)) continue;
      payments = [
        ...payments,
        {
          id: `pending-${item.clientId}`,
          householdId: item.householdId,
          houseNo: item.houseNo,
          amount: Number(item.input.amount),
          method: item.input.method,
          paidOn: item.input.paidOn,
          edits: [],
          recordedBy: '',
          recordedAt: item.at,
          pending: true,
        },
      ];
      exemptIds = exemptIds.filter((id) => id !== item.householdId);
    } else if (item.kind === 'exempt' && item.collectionId === collection.id) {
      exemptIds = exemptIds.filter((id) => id !== item.householdId);
      if (item.exempt) {
        exemptIds = [...exemptIds, item.householdId];
        payments = payments.filter((p) => !(p.pending && p.householdId === item.householdId));
      }
    } else if (item.kind === 'meterReadings' && item.collectionId === collection.id && collection.meter) {
      const submittedIds = new Set(item.input.readings.map((r) => r.householdId));
      const keptLeft = collection.meter.readings.filter((r) => !r.householdId || !submittedIds.has(r.householdId));
      const typed = item.input.readings.flatMap((r) =>
        r.prev === null && r.curr === null
          ? []
          : [{ householdId: r.householdId, houseNo: r.houseNo, prev: r.prev, curr: r.curr }],
      );
      collection = {
        ...collection,
        meter: {
          ...collection.meter,
          billAmount: item.input.billAmount,
          otherBills: item.input.otherBills,
          readings: [...keptLeft, ...typed],
        },
      };
    }
  }
  return collection === detail.collection && payments === detail.payments && exemptIds === detail.exemptIds
    ? detail
    : { collection, payments, exemptIds };
}

/** The notice's replies as this phone sees them, with "told in person" marks not sent yet. */
export function withPendingNotice(detail: NoticeDetail, pending: OutboxItem[]): NoticeDetail {
  let { acks } = detail;
  for (const item of pending) {
    if (item.kind !== 'told' || item.noticeId !== detail.notice.id) continue;
    const existing = acks.find((a) => a.householdId === item.householdId);
    if (existing && !existing.inPerson) continue; // the household answered online themselves
    acks = acks.filter((a) => a.householdId !== item.householdId);
    if (item.told) acks = [...acks, { householdId: item.householdId, at: item.at, inPerson: true, pending: true }];
  }
  return acks === detail.acks ? detail : { ...detail, acks };
}

/** How many receipt photos of each expense still wait on this phone. */
export function pendingPhotoCounts(pending: OutboxItem[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of pending) if (item.kind === 'photo') counts[item.expenseId] = (counts[item.expenseId] ?? 0) + 1;
  return counts;
}

/** How many utility bill photos of each meter collection still wait on this phone. */
export function pendingBillPhotoCounts(pending: OutboxItem[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of pending) if (item.kind === 'billPhoto') counts[item.collectionId] = (counts[item.collectionId] ?? 0) + 1;
  return counts;
}

/** True when a meter collection has saved readings waiting offline. */
export function hasPendingMeterReadings(pending: OutboxItem[], collectionId: string): boolean {
  return pending.some((item) => item.kind === 'meterReadings' && item.collectionId === collectionId);
}
