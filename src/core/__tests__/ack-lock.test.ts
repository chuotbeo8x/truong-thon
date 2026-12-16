import { ackLockedUntil } from '../ack-lock';

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 12, 1, 0) + minutes * 60_000);

describe('ackLockedUntil', () => {
  it('is open with fewer than 5 wrong tries', () => {
    expect(ackLockedUntil([at(0), at(1), at(2), at(3)], at(4))).toBeNull();
  });

  it('locks for 10 minutes after the 5th wrong try', () => {
    const fails = [at(0), at(1), at(2), at(3), at(4)];
    expect(ackLockedUntil(fails, at(5))?.toISOString()).toBe(at(14).toISOString());
  });

  it('forgets tries older than 10 minutes', () => {
    expect(ackLockedUntil([at(0), at(1), at(2), at(3), at(4)], at(14))).toBeNull();
  });
});
