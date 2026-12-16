/** Strip Vietnamese marks: "Số nhà Đông" -> "So nha Dong". */
export function removeVietnameseMarks(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Collapse runs of whitespace and trim. */
export function squashSpaces(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}
