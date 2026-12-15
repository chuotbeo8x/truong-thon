import { BankInfo } from '../types';
import { stripVietnameseTones } from './format';

export interface BankOption {
  bin: string;
  shortName: string;
  name: string;
}

export const VIETNAM_BANKS: BankOption[] = [
  { bin: '970436', shortName: 'Vietcombank', name: 'Ngân hàng Ngoại thương (VCB)' },
  { bin: '970422', shortName: 'MBBank', name: 'Ngân hàng Quân đội (MB)' },
  { bin: '970407', shortName: 'Techcombank', name: 'Ngân hàng Kỹ thương (TCB)' },
  { bin: '970418', shortName: 'BIDV', name: 'Ngân hàng Đầu tư & Phát triển (BIDV)' },
  { bin: '970415', shortName: 'VietinBank', name: 'Ngân hàng Công thương (CTG)' },
  { bin: '970405', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp (Agribank)' },
  { bin: '970416', shortName: 'ACB', name: 'Ngân hàng Á Châu (ACB)' },
  { bin: '970432', shortName: 'VPBank', name: 'Ngân hàng Việt Nam Thịnh Vượng (VPBank)' },
  { bin: '970423', shortName: 'TPBank', name: 'Ngân hàng Tiên Phong (TPBank)' },
  { bin: '970403', shortName: 'Sacombank', name: 'Ngân hàng Sài Gòn Thương Tín (Sacombank)' },
  { bin: '970441', shortName: 'VIB', name: 'Ngân hàng Quốc tế (VIB)' },
  { bin: '970437', shortName: 'HDBank', name: 'Ngân hàng Phát triển TP.HCM (HDBank)' },
  { bin: '970443', shortName: 'SHB', name: 'Ngân hàng Sài Gòn - Hà Nội (SHB)' },
  { bin: '970426', shortName: 'MSB', name: 'Ngân hàng Hàng Hải (MSB)' },
  { bin: '970448', shortName: 'OCB', name: 'Ngân hàng Phương Đông (OCB)' },
];

export function buildVietQRUrl(
  bank: BankInfo,
  amount: number,
  addInfo: string
): string {
  const safeAccount = encodeURIComponent(bank.accountNumber.replace(/\s+/g, ''));
  const safeAmount = Math.max(0, Math.round(amount));
  const cleanInfo = stripVietnameseTones(addInfo)
    .replace(/[^a-zA-Z0-9\s\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);

  const params = new URLSearchParams();
  if (safeAmount > 0) {
    params.set('amount', String(safeAmount));
  }
  if (cleanInfo) {
    params.set('addInfo', cleanInfo);
  }
  if (bank.accountName.trim()) {
    params.set('accountName', stripVietnameseTones(bank.accountName.trim()));
  }

  return `https://img.vietqr.io/image/${bank.bankBin}-${safeAccount}-compact2.png?${params.toString()}`;
}
