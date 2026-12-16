import {
  computeMeterBill,
  findAnomalousReadings,
  meterHouseholdIds,
  meterReadHouseholdIds,
  meterUnitPrice,
  nextMeterMonth,
  type MeterCharge,
} from '../meter';

/** The TNXK group's water sheet for November 2026: house, old reading, new reading, total on the sheet. */
const NOVEMBER: [string, number, number, number][] = [
  ['102', 124, 127, 41_000],
  ['103', 404, 420, 194_000],
  ['104', 657, 660, 41_000],
  ['201', 503, 520, 206_000],
  ['203', 523, 536, 159_000],
  ['204', 439, 447, 100_000],
  ['301', 238, 245, 88_000],
  ['302', 280, 290, 123_000],
  ['303', 214, 220, 76_000],
  ['304', 228, 232, 53_000],
  ['401', 315, 324, 112_000],
  ['402', 481, 492, 135_000],
  ['403', 510, 523, 159_000],
  ['404', 275, 282, 88_000],
  ['501', 151, 157, 76_000],
  ['502', 297, 302, 64_000],
  ['503', 807, 826, 230_000],
  ['504', 61, 63, 29_000],
];

const CHARGES: MeterCharge[] = [
  { name: 'Điện bơm', amount: 1_000, basis: 'perUnit', fee: false },
  { name: 'Điện cầu thang', amount: 5_000, basis: 'perHouse', fee: false },
  { name: 'Công', amount: 1_000, basis: 'perUnit', fee: true },
];

const readings = NOVEMBER.map(([houseNo, prev, curr]) => ({ householdId: houseNo, houseNo, prev, curr }));

describe('meter collections', () => {
  it('matches the November 2026 water sheet house by house', () => {
    const bill = computeMeterBill({ charges: CHARGES, billAmount: 1_557_600, otherBills: 240_408, readings });
    expect(bill.totalUnits).toBe(159);
    expect(bill.unitPrice).toBe(9_800);
    expect(bill.dues.map((d) => d.total)).toEqual(NOVEMBER.map((row) => row[3]));
    expect(bill.dues.reduce((sum, d) => sum + d.main, 0)).toBe(1_566_000);
    expect(bill.totalDue).toBe(1_974_000);
    // The analysis of the sheets found 8.400 đ over on water and 8.592 đ over on the pump.
    expect(bill.surplus).toBe(16_992);
  });

  it('rounds the unit price to ten đồng the way the sheets did', () => {
    expect(meterUnitPrice(1_624_900, 166)).toBe(9_790);
    expect(meterUnitPrice(1_478_275, 151)).toBe(9_790);
    expect(meterUnitPrice(1_557_600, 159)).toBe(9_800);
    expect(meterUnitPrice(null, 159)).toBe(0);
    expect(meterUnitPrice(100_000, 0)).toBe(0);
  });

  it('leaves out houses not read yet and waits for the bill before working out the surplus', () => {
    const bill = computeMeterBill({
      charges: CHARGES,
      billAmount: null,
      otherBills: null,
      readings: [
        { householdId: 'a', houseNo: '1', prev: 10, curr: 13 },
        { householdId: 'b', houseNo: '2', prev: 5, curr: null },
        { householdId: 'c', houseNo: '3', prev: null, curr: 9 },
        { householdId: 'd', houseNo: '4', prev: 9, curr: 8 },
      ],
    });
    expect(bill.dues.map((d) => d.houseNo)).toEqual(['1']);
    expect(bill.dues[0]).toMatchObject({ units: 3, main: 0, charges: [3_000, 5_000, 3_000], total: 11_000 });
    expect(bill.surplus).toBeNull();
  });

  it('distinguishes read houses from owing houses when usage is 0 and no perHouse charge exists', () => {
    const sample = [
      { householdId: 'h0', houseNo: '1', prev: 10, curr: 10 },
      { householdId: 'h1', houseNo: '2', prev: 5, curr: 9 },
      { householdId: 'hNull', houseNo: '3', prev: 2, curr: null },
      { householdId: 'hLeft', houseNo: '4', prev: 1, curr: 3 },
    ];
    const current = new Set(['h0', 'h1', 'hNull']);
    const perUnitOnly: MeterCharge[] = [{ name: 'Bơm', amount: 1_000, basis: 'perUnit', fee: false }];

    expect([...meterReadHouseholdIds({ readings: sample }, current)]).toEqual(['h0', 'h1']);
    expect([...meterHouseholdIds({ readings: sample, charges: perUnitOnly }, current)]).toEqual(['h1']);
    expect([...meterHouseholdIds({ readings: sample, charges: CHARGES }, current)]).toEqual(['h0', 'h1']);
  });

  it('flags abnormal usage spikes and leaves normal variation alone', () => {
    const spiked = findAnomalousReadings([
      { householdId: 'h1', houseNo: '1', prev: 10, curr: 15 },
      { householdId: 'h2', houseNo: '2', prev: 20, curr: 27 },
      { householdId: 'h3', houseNo: '3', prev: 30, curr: 36 },
      { householdId: 'hSpike', houseNo: '4', prev: 40, curr: 160 },
    ]);
    expect([...spiked]).toEqual(['hSpike']);

    const huge = findAnomalousReadings([{ householdId: 'hBig', houseNo: '5', prev: 0, curr: 500 }]);
    expect([...huge]).toEqual(['hBig']);

    const normal = findAnomalousReadings([
      { householdId: 'a', houseNo: '1', prev: 0, curr: 10 },
      { householdId: 'b', houseNo: '2', prev: 0, curr: 15 },
      { householdId: 'c', houseNo: '3', prev: 0, curr: 18 },
      { householdId: 'd', houseNo: '4', prev: 0, curr: 25 },
    ]);
    expect(normal.size).toBe(0);
  });

  it('picks the next unused month and year for a template', () => {
    const dec = new Date(2026, 11, 15);
    expect(nextMeterMonth([], dec)).toEqual({ month: 12, year: 2026 });
    expect(nextMeterMonth(['Tiền nước tháng 11/2026'], dec)).toEqual({ month: 12, year: 2026 });
    expect(nextMeterMonth(['Tiền nước tháng 11/2026', 'Tiền nước tháng 12/2026'], dec)).toEqual({
      month: 1,
      year: 2027,
    });
    expect(nextMeterMonth(['Tiền nước tháng 12/2026', 'Tiền nước tháng 1/2027'], dec)).toEqual({
      month: 2,
      year: 2027,
    });
  });
});
