/** Formats a numeric amount to Vietnamese Dong string (e.g. 130.000 đ) */
export function formatVND(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('vi-VN')} đ`;
}

/** Formats water volume (e.g. 14 m³) */
export function formatWater(m3: number): string {
  const safe = Number.isFinite(m3) ? m3 : 0;
  return `${safe.toLocaleString('vi-VN')} m³`;
}

/** Extracts 1–2 uppercase initials cleanly from a full Vietnamese name */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TT';
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const first = parts[0].charAt(0);
  const last = parts[parts.length - 1].charAt(0);
  return `${first}${last}`.toUpperCase();
}

/** Formats an ISO date string to relative Vietnamese date label */
export function formatRelativeDate(
  iso?: string,
  now: Date = new Date()
): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();

  const diffDays = Math.round(
    (startOfToday - startOfTarget) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays > 1 && diffDays <= 30) return `${diffDays} ngày trước`;

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/** Validates standard Vietnamese mobile phone numbers */
export function isValidVietnamesePhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s.\-()]/g, '');
  if (!cleaned) return false;
  return /^(0|\+84)[35789]\d{8}$/.test(cleaned);
}

/** Strips Vietnamese diacritics for bank transfer descriptions & filenames */
export function stripVietnameseTones(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}
