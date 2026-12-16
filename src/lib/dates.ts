/** Today as "2026-12-12" in the phone's own time zone (never toISOString, which is UTC). */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "12/12/2026" or "12-12-2026" -> "2026-12-12"; null when it is not a real day. */
export function parseDayMonthYear(input: string): string | null {
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(input.trim());
  if (!match) return null;
  const [, d, m, y] = match.map(Number) as [number, number, number, number];
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return todayIso(date);
}

/** "2026-12-12" -> "12/12/2026", the way people type it. */
export function toDayMonthYear(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** "19:30" -> [19, 30]; null when it is not a real time. */
export function parseHourMinute(input: string): [number, number] | null {
  const match = /^(\d{1,2})[:h.](\d{2})$/.exec(input.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h < 24 && m < 60 ? [h, m] : null;
}

/** Local day + time -> ISO string with the phone's offset, e.g. "2026-12-20T19:30:00+07:00". */
export function toLocalIsoDateTime(dayIso: string, [h, m]: [number, number]): string {
  const [y, mo, d] = dayIso.split('-').map(Number) as [number, number, number];
  const date = new Date(y, mo - 1, d, h, m);
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return `${dayIso}T${pad(h)}:${pad(m)}:00${sign}${pad(offset / 60)}:${pad(offset % 60)}`;
}

/** Local day ("2026-12-20") and time ("19:30") from an ISO timestamp. */
export function toLocalDayAndTime(iso: string): { day: string; time: string } {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    day: todayIso(date),
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

/** Digits only, for money typed as "200.000" or "200000". */
export function parseAmount(input: string): number | null {
  const digits = input.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : null;
}
