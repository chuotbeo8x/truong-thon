import { extractPublicSlug, removeVietnameseMarks, squashSpaces, suggestGroupCode } from '../text';

describe('text helpers', () => {
  it('strips Vietnamese marks and normalizes whitespace', () => {
    expect(removeVietnameseMarks('Đường Nguyễn Du — Tổ 15')).toBe('Duong Nguyen Du — To 15');
    expect(squashSpaces('  Tổ   22  \n  Hoà   Bình ')).toBe('Tổ 22 Hoà Bình');
  });

  it('suggests valid 2-6 uppercase group codes from group names', () => {
    expect(suggestGroupCode('Tổ 22')).toBe('TO22');
    expect(suggestGroupCode('Tổ 7')).toBe('TO7');
    expect(suggestGroupCode('Khu A')).toBe('KHUA');
    expect(suggestGroupCode('Thanh Niên Xung Kích')).toBe('TNXK');
    expect(suggestGroupCode('Tổ dân phố 15')).toBe('TDP15');
    expect(suggestGroupCode('   ')).toBe('');
    expect(suggestGroupCode('A')).toBe('');
  });

  it('extracts public slugs from full links, paths, or bare slugs', () => {
    expect(extractPublicSlug('https://truong-thon.web.app/t/tnxk')).toBe('tnxk');
    expect(extractPublicSlug('https://truong-thon.web.app/t/ab12cd/n/n1?utm=zalo#top')).toBe('ab12cd');
    expect(extractPublicSlug('truongthon://t/Ab_12-xy')).toBe('ab_12-xy');
    expect(extractPublicSlug('/t/to22/c/c1')).toBe('to22');
    expect(extractPublicSlug('  TNXK  ')).toBe('tnxk');
    expect(extractPublicSlug('')).toBeNull();
    expect(extractPublicSlug('https://google.com')).toBeNull();
    expect(extractPublicSlug('tổ dân phố 1')).toBeNull();
  });
});
