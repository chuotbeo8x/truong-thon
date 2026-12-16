/** Strip Vietnamese marks: "Số nhà Đông" -> "So nha Dong". */
export function removeVietnameseMarks(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Collapse runs of whitespace and trim. */
export function squashSpaces(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

/** Suggests a 2–6 char uppercase group transfer code from its Vietnamese name (e.g. "Tổ 22" -> "TO22", "Thanh Niên Xung Kích" -> "TNXK"). */
export function suggestGroupCode(name: string): string {
  const ascii = removeVietnameseMarks(name).toUpperCase().replace(/[^A-Z0-9\s]/g, ' ');
  const words = ascii.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) {
    const code = words[0]!.slice(0, 6);
    return code.length >= 2 ? code : '';
  }
  const combined = words.join('');
  if (combined.length <= 6) return combined;
  const digits = words.filter((w) => /^\d+$/.test(w)).join('');
  const nonDigits = words.filter((w) => !/^\d+$/.test(w));
  const initials = nonDigits.map((w) => w[0]!).join('');
  const candidate = `${initials}${digits}`.slice(0, 6);
  if (candidate.length >= 2) return candidate;
  const fallback = combined.slice(0, 6);
  return fallback.length >= 2 ? fallback : '';
}

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{1,63}$/i;

/** Extracts the group slug from either a pasted full URL (/t/<slug>/...) or a bare slug string. */
export function extractPublicSlug(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = /(?:^|\/)t\/([a-z0-9][a-z0-9_-]{1,63})(?:[/?#]|$)/i.exec(trimmed);
  if (match) return match[1]!.toLowerCase();
  if (!/[:/?#\s]/.test(trimmed) && SLUG_RE.test(trimmed)) return trimmed.toLowerCase();
  return null;
}
