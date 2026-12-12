import { removeVietnameseMarks, squashSpaces } from './text';

/** Banks cut transfer notes at different lengths; 25 is safe for VietQR field 62-08. */
export const TRANSFER_NOTE_MAX = 25;

function tlv(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, start 0xFFFF), as EMVCo QR requires. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Note banks accept: no marks, A–Z, 0–9 and spaces, at most 25 characters. */
export function toTransferText(input: string): string {
  const plain = removeVietnameseMarks(input).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ');
  return squashSpaces(plain).slice(0, TRANSFER_NOTE_MAX).trim();
}

/** "TNXK SO 15" for group code TNXK and house 15. */
export function buildTransferNote(groupCode: string, houseNo: string): string {
  return toTransferText(`${groupCode} SO ${houseNo}`);
}

export interface VietQrInput {
  bankBin: string;
  accountNo: string;
  amount?: number;
  note?: string;
}

/** Text to draw as a QR code that any Vietnamese banking app can scan (NAPAS 247 transfer). */
export function buildVietQrPayload({ bankBin, accountNo, amount, note }: VietQrInput): string {
  const hasAmount = typeof amount === 'number' && amount > 0;
  const beneficiary = tlv('00', bankBin) + tlv('01', accountNo);
  const merchant = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');
  const cleanNote = note ? toTransferText(note) : '';
  const body =
    tlv('00', '01') +
    tlv('01', hasAmount ? '12' : '11') +
    tlv('38', merchant) +
    tlv('53', '704') +
    (hasAmount ? tlv('54', String(amount)) : '') +
    tlv('58', 'VN') +
    (cleanNote ? tlv('62', tlv('08', cleanNote)) : '') +
    '6304';
  return body + crc16(body);
}
