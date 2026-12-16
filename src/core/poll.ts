/** Polls ("Lấy ý kiến"): one vote per house, open until its last day or until closed by hand. */
export interface PollTiming {
  closesOn: string | null;
  closedAt: string | null;
}

/** `today` is a day string such as "2026-12-14"; the last day still counts. */
export function pollIsOpen(poll: PollTiming, today: string): boolean {
  return !poll.closedAt && (!poll.closesOn || today <= poll.closesOn);
}

/** Votes per option, in the options' order. Votes for an option that no longer exists are left out. */
export function tallyVotes(optionCount: number, votes: readonly { option: number }[]): number[] {
  const counts = Array.from({ length: optionCount }, () => 0);
  for (const v of votes) if (v.option >= 0 && v.option < optionCount) counts[v.option]! += 1;
  return counts;
}

/** Households see results once the poll is closed, or straight away when the group chose so. */
export function pollResultsPublic(poll: PollTiming & { showResults: boolean }, today: string): boolean {
  return poll.showResults || !pollIsOpen(poll, today);
}
