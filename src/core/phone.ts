/**
 * Vietnamese phone numbers: mobiles have 10 digits, landlines 11, both start with 0.
 * "+84 912 345 678" and "0912.345.678" both become "0912345678".
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s.\-()]/g, '');
  let local = digits;
  if (local.startsWith('+84')) local = `0${local.slice(3)}`;
  else if (local.startsWith('84') && local.length >= 11) local = `0${local.slice(2)}`;
  return /^0\d{9,10}$/.test(local) ? local : null;
}

export function isLastFourInput(input: string): boolean {
  return /^\d{4}$/.test(input);
}

/** True when the 4 digits match the end of any of the household's numbers. */
export function matchesLastFour(input: string, phones: readonly (string | null | undefined)[]): boolean {
  if (!isLastFourInput(input)) return false;
  return phones.some((phone) => typeof phone === 'string' && phone.length >= 4 && phone.endsWith(input));
}
