import { LIMITS } from './limits';
import { houseNumberKey } from './house-number';
import { normalizePhone } from './phone';
import { squashSpaces } from './text';

export type ImportErrorCode =
  | 'missingHouseNo'
  | 'houseNoTooLong'
  | 'nameTooLong'
  | 'invalidPhone'
  | 'invalidProxyPhone'
  | 'duplicateInPaste';

export interface ImportRow {
  line: number; // 1-based line in what was pasted
  houseNo: string;
  name: string;
  phone: string | null;
  proxyPhone: string | null;
  errors: ImportErrorCode[];
}

const HEADER_PATTERN = /^(so nha|số nhà|dia chi|địa chỉ|house)/i;

function splitCells(line: string): string[] {
  // Excel and Google Sheets paste with tabs; a hand-typed list may use commas.
  const cells = line.includes('\t') ? line.split('\t') : line.split(',');
  return cells.map((cell) => squashSpaces(cell));
}

function readPhone(raw: string): { value: string | null; ok: boolean } {
  if (!raw) return { value: null, ok: true };
  const value = normalizePhone(raw);
  return { value, ok: value !== null };
}

/** Columns: house number, representative name, phone, relative's phone. */
export function parsePastedHouseholds(text: string): ImportRow[] {
  const rows: ImportRow[] = [];
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/);
  lines.forEach((rawLine, index) => {
    if (!rawLine.trim()) return;
    const [houseNo = '', name = '', phoneRaw = '', proxyRaw = ''] = splitCells(rawLine);
    if (rows.length === 0 && HEADER_PATTERN.test(houseNo)) return;

    const errors: ImportErrorCode[] = [];
    if (!houseNo) errors.push('missingHouseNo');
    if (houseNo.length > LIMITS.houseNoMax) errors.push('houseNoTooLong');
    if (name.length > LIMITS.nameMax) errors.push('nameTooLong');
    const phone = readPhone(phoneRaw);
    if (!phone.ok) errors.push('invalidPhone');
    const proxy = readPhone(proxyRaw);
    if (!proxy.ok) errors.push('invalidProxyPhone');

    const key = houseNumberKey(houseNo);
    if (houseNo && seen.has(key)) errors.push('duplicateInPaste');
    if (houseNo) seen.add(key);

    rows.push({ line: index + 1, houseNo, name, phone: phone.value, proxyPhone: proxy.value, errors });
  });
  return rows;
}

export type MergeChoice = 'keepOld' | 'takeNew' | 'addBoth';

/** Valid rows whose house number already exists in the group. */
export function findConflicts(rows: readonly ImportRow[], existingHouseNos: readonly string[]): ImportRow[] {
  const existing = new Set(existingHouseNos.map(houseNumberKey));
  return rows.filter((row) => row.errors.length === 0 && existing.has(houseNumberKey(row.houseNo)));
}

/** For "thêm cả hai": the new row becomes "15 (2)", "15 (3)"… whichever is free. */
export function nextFreeHouseNo(houseNo: string, taken: readonly string[]): string {
  const keys = new Set(taken.map(houseNumberKey));
  for (let n = 2; n < LIMITS.householdsPerGroup + 2; n += 1) {
    const candidate = `${houseNo} (${n})`;
    if (!keys.has(houseNumberKey(candidate))) return candidate;
  }
  return `${houseNo} (${Date.now()})`;
}
