import { matchesLastFour, normalizePhone } from '../phone';

describe('normalizePhone', () => {
  it.each([
    ['0912 345 678', '0912345678'],
    ['+84912345678', '0912345678'],
    ['84912345678', '0912345678'],
    ['0912.345.678', '0912345678'],
    ['024 3869 1234', '02438691234'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(['', '12345', '091234567a', '1912345678', '091234567890'])('rejects %s', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe('matchesLastFour', () => {
  const phones = ['0912345678', null, '0987650001'];

  it('accepts the household or the relative', () => {
    expect(matchesLastFour('5678', phones)).toBe(true);
    expect(matchesLastFour('0001', phones)).toBe(true);
  });

  it('rejects wrong or badly shaped input', () => {
    expect(matchesLastFour('1234', phones)).toBe(false);
    expect(matchesLastFour('678', phones)).toBe(false);
    expect(matchesLastFour('56789', phones)).toBe(false);
    expect(matchesLastFour('5678', [null, undefined])).toBe(false);
  });
});
