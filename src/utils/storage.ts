import { CommunityState } from '../types';

export const STORAGE_KEY = 'truong_thon_state_v1';

function isValidCommunityState(raw: unknown): raw is CommunityState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<CommunityState>;
  return (
    typeof candidate.version === 'number' &&
    typeof candidate.name === 'string' &&
    typeof candidate.activePeriodId === 'string' &&
    Boolean(candidate.profile && typeof candidate.profile.name === 'string') &&
    Boolean(
      candidate.periods &&
        typeof candidate.periods === 'object' &&
        candidate.periods[candidate.activePeriodId]
    )
  );
}

export function loadCommunityState(
  fallback: () => CommunityState
): CommunityState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback();
  }
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) return fallback();
    const parsed: unknown = JSON.parse(serialized);
    if (isValidCommunityState(parsed)) {
      return parsed;
    }
    return fallback();
  } catch {
    return fallback();
  }
}

export function saveCommunityState(state: CommunityState): {
  ok: boolean;
  error?: string;
} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'Trình duyệt không hỗ trợ lưu trữ cục bộ.' };
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Không thể lưu dữ liệu vào bộ nhớ trình duyệt.',
    };
  }
}

export function clearCommunityState(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export function parseImportedState(raw: string): CommunityState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidCommunityState(parsed)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportStateToJsonFile(state: CommunityState): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadTextFile(
    `truong-thon-backup-${dateStamp}.json`,
    JSON.stringify(state, null, 2),
    'application/json;charset=utf-8'
  );
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
