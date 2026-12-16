import { pollIsOpen, pollResultsPublic, sortByHouseNumber, summarizeFund, tallyVotes } from './_core';
import { db, groupRef, sub, todayIsoVietnam } from './helpers';

/**
 * Rebuilds the single read-only public snapshot at `publicPages/{slug}` for a live group.
 * Strictly strips all PII (resident names, phones, proxyPhones, exemptions, familyEvents, individual votes).
 */
export async function rebuildPublicPage(groupId: string): Promise<void> {
  const gSnap = await groupRef(groupId).get();
  if (!gSnap.exists) return;
  const g = gSnap.data()!;
  const slug = g.slug as string;

  if (g.deletedAt) {
    await db.collection('publicPages').doc(slug).delete();
    return;
  }

  const [householdsSnap, noticesSnap, acksSnap, collectionsSnap, paymentsSnap, expensesSnap, pollsSnap, votesSnap, rostersSnap] =
    await Promise.all([
      sub(groupId, 'households').get(),
      sub(groupId, 'notices').get(),
      sub(groupId, 'acks').get(),
      sub(groupId, 'collections').get(),
      sub(groupId, 'payments').get(),
      sub(groupId, 'expenses').get(),
      sub(groupId, 'polls').get(),
      sub(groupId, 'votes').get(),
      sub(groupId, 'rosters').get(),
    ]);

  const households = sortByHouseNumber(
    householdsSnap.docs.map((d) => ({
      id: d.id,
      houseNo: String(d.data().houseNo ?? ''),
    })),
  );
  const householdCount = households.length;

  const ackCounts = new Map<string, number>();
  for (const d of acksSnap.docs) {
    const nid = d.data().noticeId as string;
    ackCounts.set(nid, (ackCounts.get(nid) ?? 0) + 1);
  }

  const notices = noticesSnap.docs
    .map((d) => {
      const n = d.data();
      return {
        id: d.id,
        title: String(n.title ?? ''),
        body: String(n.body ?? ''),
        meetingAt: (n.meetingAt as string | null) ?? null,
        needsAck: Boolean(n.needsAck),
        createdAt: String(n.createdAt ?? ''),
        editCount: Number(n.editCount ?? 0),
        editedAt: (n.editedAt as string | null) ?? null,
        ackCount: ackCounts.get(d.id) ?? 0,
        householdCount,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const allPayments = paymentsSnap.docs.map((d) => {
    const p = d.data();
    return {
      collectionId: String(p.collectionId ?? ''),
      householdId: (p.householdId as string | null) ?? null,
      houseNo: String(p.houseNo ?? ''),
      amount: Number(p.amount ?? 0),
      edits: Array.isArray(p.edits) ? p.edits : [],
    };
  });

  const collections = collectionsSnap.docs
    .map((d) => {
      const c = d.data();
      const own = allPayments.filter((p) => p.collectionId === d.id);
      const totals = new Map<string, { houseNo: string; amount: number; edited: boolean }>();
      for (const p of own) {
        const key = p.householdId ?? `left:${p.houseNo}`;
        const cur = totals.get(key);
        totals.set(key, {
          houseNo: p.houseNo,
          amount: (cur?.amount ?? 0) + p.amount,
          edited: (cur?.edited ?? false) || p.edits.length > 0,
        });
      }
      const showAmounts = Boolean(c.showAmounts);
      const kind = c.kind as 'fixed' | 'voluntary' | 'meter';
      const contributions = sortByHouseNumber([...totals.values()]).map(({ houseNo, amount, edited }) => ({
        houseNo,
        amount: showAmounts ? amount : null,
        edited,
      }));
      return {
        id: d.id,
        name: String(c.name ?? ''),
        kind,
        fixedAmount: (c.fixedAmount as number | null) ?? null,
        dueOn: (c.dueOn as string | null) ?? null,
        showAmounts,
        lockedAt: (c.lockedAt as string | null) ?? null,
        createdAt: String(c.createdAt ?? ''),
        meter: c.meter ?? null,
        contributions,
        collected: own.reduce((sum, p) => sum + p.amount, 0),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const expenses = expensesSnap.docs
    .map((d) => {
      const e = d.data();
      return {
        id: d.id,
        amount: Number(e.amount ?? 0),
        note: String(e.note ?? ''),
        spentOn: String(e.spentOn ?? ''),
        photos: Array.isArray(e.photos) ? (e.photos as string[]) : [],
      };
    })
    .sort((a, b) => b.spentOn.localeCompare(a.spentOn));

  const fund = summarizeFund(allPayments, expenses);
  const today = todayIsoVietnam();

  const votesByPoll = new Map<string, { option: number }[]>();
  for (const d of votesSnap.docs) {
    const v = d.data();
    const pid = String(v.pollId ?? '');
    const list = votesByPoll.get(pid) ?? [];
    list.push({ option: Number(v.option ?? -1) });
    votesByPoll.set(pid, list);
  }

  const polls = pollsSnap.docs
    .map((d) => {
      const p = d.data();
      const options = Array.isArray(p.options) ? (p.options as string[]) : [];
      const pollTiming = {
        closesOn: (p.closesOn as string | null) ?? null,
        closedAt: (p.closedAt as string | null) ?? null,
        showResults: Boolean(p.showResults),
      };
      const pollVotes = votesByPoll.get(d.id) ?? [];
      const open = pollIsOpen(pollTiming, today);
      const counts = pollResultsPublic(pollTiming, today) ? tallyVotes(options.length, pollVotes) : null;
      return {
        id: d.id,
        question: String(p.question ?? ''),
        note: String(p.note ?? ''),
        options,
        closesOn: pollTiming.closesOn,
        closedAt: pollTiming.closedAt,
        showResults: pollTiming.showResults,
        createdAt: String(p.createdAt ?? ''),
        open,
        counts,
        voteCount: pollVotes.length,
        householdCount,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const rosters = rostersSnap.docs
    .map((d) => {
      const r = d.data();
      const skipSet = new Set(Array.isArray(r.skipIds) ? (r.skipIds as string[]) : []);
      return {
        id: d.id,
        name: String(r.name ?? ''),
        startOn: String(r.startOn ?? ''),
        everyWeeks: r.everyWeeks as 1 | 2 | 4,
        housesPerTurn: Number(r.housesPerTurn ?? 1),
        order: households.filter((h) => !skipSet.has(h.id)),
        changes: Array.isArray(r.changes) ? r.changes : [],
        done: Array.isArray(r.done) ? r.done : [],
        createdAt: String(r.createdAt ?? ''),
      };
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(({ createdAt: _createdAt, ...rest }) => rest);

  const page = {
    group: {
      slug,
      name: String(g.name ?? ''),
      area: String(g.area ?? ''),
      code: String(g.code ?? ''),
      bankBin: String(g.bankBin ?? ''),
      accountNo: String(g.accountNo ?? ''),
      accountName: String(g.accountName ?? ''),
    },
    notices,
    collections,
    expenses,
    fund,
    polls,
    rosters,
  };

  await Promise.all([
    db.collection('publicPages').doc(slug).set({
      page,
      houses: households,
      updatedAt: new Date().toISOString(),
    }),
    db.collection('slugIndex').doc(slug).set({ groupId, slug }),
  ]);
}
