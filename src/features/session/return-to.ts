import { STORAGE_KEYS, storage } from '@/lib/storage';

let memoryReturnTo: string | null = null;

/** Keeps only internal app paths (not root or /groups) so redirect targets stay safe. */
export function sanitizeReturnTo(path: string | null | undefined): string | null {
  if (!path) return null;
  const trimmed = path.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (trimmed === '/' || trimmed === '/groups') return null;
  return trimmed;
}

export function rememberReturnTo(path: string): void {
  const clean = sanitizeReturnTo(path);
  if (!clean) return;
  memoryReturnTo = clean;
  void storage.set(STORAGE_KEYS.returnTo, clean);
}

export function peekReturnToSync(): string | null {
  return memoryReturnTo;
}

export async function readReturnTo(): Promise<string | null> {
  if (memoryReturnTo) return memoryReturnTo;
  const saved = sanitizeReturnTo(await storage.get<string>(STORAGE_KEYS.returnTo));
  memoryReturnTo = saved;
  return saved;
}

export async function clearReturnTo(): Promise<void> {
  memoryReturnTo = null;
  await storage.remove(STORAGE_KEYS.returnTo);
}
