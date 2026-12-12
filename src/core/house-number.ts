const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

/** Natural order so "2" < "10" < "15A". Used for lists and the printed A4 sheet. */
export function compareHouseNumbers(a: string, b: string): number {
  return collator.compare(a.trim(), b.trim());
}

export function sortByHouseNumber<T extends { houseNo: string }>(items: readonly T[]): T[] {
  return [...items].sort((x, y) => compareHouseNumbers(x.houseNo, y.houseNo));
}

/** Same house number check: ignores case, marks and extra spaces. */
export function houseNumberKey(houseNo: string): string {
  return houseNo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
