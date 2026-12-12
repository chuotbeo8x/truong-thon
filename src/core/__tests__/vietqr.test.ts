import { buildTransferNote, buildVietQrPayload, crc16, toTransferText } from '../vietqr';

describe('crc16', () => {
  it('matches the CRC-16/CCITT-FALSE check value', () => {
    expect(crc16('123456789')).toBe('29B1');
  });
});

describe('transfer note', () => {
  it('drops marks and symbols', () => {
    expect(toTransferText('Quỹ khuyến học – nhà số 15/3')).toBe('QUY KHUYEN HOC NHA SO 15');
  });

  it('builds group code + house number', () => {
    expect(buildTransferNote('tnxk', 'Số 15A')).toBe('TNXK SO SO 15A');
    expect(buildTransferNote('TNXK', '15A')).toBe('TNXK SO 15A');
  });

  it('never goes past 25 characters', () => {
    expect(buildTransferNote('TNXK', 'Ngõ 123 ngách 45 hẻm 67 nhà 89').length).toBeLessThanOrEqual(25);
  });
});

describe('buildVietQrPayload', () => {
  const base = { bankBin: '970436', accountNo: '0011001234567' };

  it('builds a fixed-amount transfer', () => {
    const payload = buildVietQrPayload({ ...base, amount: 100000, note: 'TNXK SO 15' });
    expect(payload).toBe(
      '00020101021238570010A00000072701270006970436011300110012345670208QRIBFTTA53037045406100000' +
        '5802VN62140810TNXK SO 156304' +
        crc16(
          '00020101021238570010A00000072701270006970436011300110012345670208QRIBFTTA53037045406100000' +
            '5802VN62140810TNXK SO 156304',
        ),
    );
  });

  it('leaves amount out for "tuỳ tâm"', () => {
    const payload = buildVietQrPayload(base);
    expect(payload.startsWith('000201010211')).toBe(true);
    expect(payload).not.toContain('5406');
    expect(payload).not.toContain('62');
  });

  it('ends with a valid checksum', () => {
    const payload = buildVietQrPayload({ ...base, amount: 50000, note: 'abc' });
    expect(crc16(payload.slice(0, -4))).toBe(payload.slice(-4));
  });
});
