import i18n from './i18n';

function locale(): string {
  return i18n.language === 'en' ? 'en-US' : 'vi-VN';
}

/** 12450000 -> "12.450.000 đ" (vi) or "12,450,000 VND" (en). */
export function formatMoney(amount: number): string {
  const number = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(amount);
  return i18n.t('common:money', { amount: number });
}

/** "2026-12-12" -> "12/12/2026" (vi). */
export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(`${value.slice(0, 10)}T00:00:00`) : value;
  return new Intl.DateTimeFormat(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

/** "2026-12-14" -> "CN, 14/12" (vi): a turn's day, with the weekday people plan around. */
export function formatWeekdayDate(day: string): string {
  const date = new Date(`${day.slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat(locale(), { weekday: 'short', day: '2-digit', month: '2-digit' }).format(date);
}

export function formatTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(date);
}

/** "0912000101" -> "0912 000 101", easier to read out. */
export function formatPhone(phone: string): string {
  return phone.length === 10 ? `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}` : phone;
}
