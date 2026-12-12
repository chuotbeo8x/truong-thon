import { strFromU8, unzipSync } from 'fflate';

import { buildWorkbook, sheetNames } from '../xlsx';

describe('buildWorkbook', () => {
  it('writes each sheet with text, numbers and empty cells', () => {
    const bytes = buildWorkbook([
      {
        name: 'Hộ dân',
        header: true,
        rows: [
          ['Số nhà', 'Tên'],
          ['12A', 'Bà Lan & con'],
        ],
      },
      { name: 'Khoản chi', rows: [['Bóng đèn', 450000, null]] },
    ]);
    const files = unzipSync(bytes);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        '[Content_Types].xml',
        'xl/workbook.xml',
        'xl/worksheets/sheet1.xml',
        'xl/worksheets/sheet2.xml',
      ]),
    );
    const workbook = strFromU8(files['xl/workbook.xml']);
    expect(workbook).toContain('name="Hộ dân"');
    const first = strFromU8(files['xl/worksheets/sheet1.xml']);
    expect(first).toContain('Bà Lan &amp; con');
    expect(first).toContain('state="frozen"');
    const second = strFromU8(files['xl/worksheets/sheet2.xml']);
    expect(second).toContain('<c r="B1" s="2"><v>450000</v></c>');
    expect(second).not.toContain('C1');
  });
});

describe('sheetNames', () => {
  it('drops characters Excel refuses, shortens and keeps names apart', () => {
    expect(sheetNames(['Quỹ Tết 2027/2028', 'Quỹ Tết 2027/2028', 'a'.repeat(40)])).toEqual([
      'Quỹ Tết 2027 2028',
      'Quỹ Tết 2027 2028 2',
      'a'.repeat(31),
    ]);
  });
});
