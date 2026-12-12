import { findConflicts, nextFreeHouseNo, parsePastedHouseholds } from '../house-import';
import { compareHouseNumbers } from '../house-number';

describe('parsePastedHouseholds', () => {
  it('reads Excel tabs and skips the header row', () => {
    const rows = parsePastedHouseholds(
      'Số nhà\tTên\tĐiện thoại\tNgười nhận thay\n15\tNguyễn Văn A\t0912 345 678\t\n16\tTrần B\t\t+84987650001\n',
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ line: 2, houseNo: '15', phone: '0912345678', proxyPhone: null, errors: [] });
    expect(rows[1]).toMatchObject({ houseNo: '16', phone: null, proxyPhone: '0987650001', errors: [] });
  });

  it('marks bad rows and keeps good ones', () => {
    const lines = Array.from({ length: 48 }, (_, i) => `${i + 1}\tHộ ${i + 1}\t09123456${String(i).padStart(2, '0')}`);
    lines.push('\tThiếu số nhà\t0912345678');
    lines.push('50\tSai số\t12345');
    const rows = parsePastedHouseholds(lines.join('\n'));
    expect(rows).toHaveLength(50);
    expect(rows.filter((r) => r.errors.length === 0)).toHaveLength(48);
    expect(rows[48].errors).toContain('missingHouseNo');
    expect(rows[49].errors).toContain('invalidPhone');
  });

  it('accepts commas and flags repeats inside the paste', () => {
    const rows = parsePastedHouseholds('7, An\n7 , Bình');
    expect(rows[0].errors).toEqual([]);
    expect(rows[1].errors).toEqual(['duplicateInPaste']);
  });

  it('flags a house number that is too long', () => {
    expect(parsePastedHouseholds('x'.repeat(41))[0].errors).toContain('houseNoTooLong');
  });
});

describe('merging into an existing group', () => {
  it('finds house numbers already in the group, ignoring case and marks', () => {
    const rows = parsePastedHouseholds('15a\tA\n20\tB');
    expect(findConflicts(rows, ['15A', '3']).map((r) => r.houseNo)).toEqual(['15a']);
  });

  it('picks the next free name for "thêm cả hai"', () => {
    expect(nextFreeHouseNo('15', ['15', '15 (2)'])).toBe('15 (3)');
  });
});

describe('compareHouseNumbers', () => {
  it('sorts like a street', () => {
    expect(['10', '2', '2B', '1'].sort(compareHouseNumbers)).toEqual(['1', '2', '2B', '10']);
  });
});
