import { ZodError } from 'zod';

/** Every error the screens show is one of these keys in locales/<lang>/errors.json. */
export type AppErrorKey =
  | 'network'
  | 'notSignedIn'
  | 'signInCancelled'
  | 'leaderOnly'
  | 'collectionLocked'
  | 'limitHouseholds'
  | 'limitHelpers'
  | 'limitGroups'
  | 'limitPhotos'
  | 'limitMeterTemplates'
  | 'limitRosters'
  | 'householdNoticeNeeded'
  | 'notAHelper'
  | 'invitationInvalid'
  | 'confirmNameMismatch'
  | 'duplicateHouseNo'
  | 'alreadyRecorded'
  | 'removedFromGroup'
  | 'notFound'
  | 'invalidInput'
  | 'unknown';

export interface AppError {
  key: AppErrorKey;
  /** Field-level messages from form checks: field name -> errors.json key. */
  fields?: Record<string, string>;
}

// Words raised by server functions and rules -> screen messages.
const SERVER_CODES: Record<string, AppErrorKey> = {
  not_signed_in: 'notSignedIn',
  unauthenticated: 'notSignedIn',
  sign_in_cancelled: 'signInCancelled',
  'auth/popup-closed-by-user': 'signInCancelled',
  'auth/cancelled-popup-request': 'signInCancelled',
  leader_only: 'leaderOnly',
  collection_locked: 'collectionLocked',
  limit_households: 'limitHouseholds',
  limit_helpers: 'limitHelpers',
  limit_groups: 'limitGroups',
  limit_photos: 'limitPhotos',
  limit_meter_templates: 'limitMeterTemplates',
  limit_rosters: 'limitRosters',
  household_notice_needed: 'householdNoticeNeeded',
  invalid_input: 'invalidInput',
  not_a_helper: 'notAHelper',
  invitation_invalid: 'invitationInvalid',
  confirm_name_mismatch: 'confirmNameMismatch',
  households_house_no: 'duplicateHouseNo',
  payments_one_per_household: 'alreadyRecorded',
  removed_from_group: 'removedFromGroup',
  not_found: 'notFound',
};

const PERMANENT_OUTBOX_ERRORS: ReadonlySet<AppErrorKey> = new Set([
  'collectionLocked',
  'alreadyRecorded',
  'leaderOnly',
  'limitPhotos',
  'notFound',
  'invalidInput',
  'removedFromGroup',
  'duplicateHouseNo',
  'householdNoticeNeeded',
]);

function fromText(text: string): AppErrorKey | null {
  for (const [code, key] of Object.entries(SERVER_CODES)) {
    if (text.includes(code)) return key;
  }
  if (
    /network|fetch failed|failed to fetch|timeout|timed out|deadline-exceeded|unavailable|network-request-failed|abort|econnrefused|econnreset|socket|502|503|504|bad gateway|service unavailable/i.test(
      text,
    )
  ) {
    return 'network';
  }
  return null;
}

export function toAppError(error: unknown): AppError {
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join('.')] = issue.message;
    return { key: 'invalidInput', fields };
  }
  if (typeof error === 'object' && error !== null) {
    const code = 'code' in error ? String((error as { code: unknown }).code) : '';
    const message = 'message' in error ? String((error as { message: unknown }).message) : '';
    const combined = `${code} ${message}`.trim();
    return { key: fromText(combined) ?? 'unknown' };
  }
  return { key: 'unknown' };
}

/** True only when the server/domain explicitly rejected an outbox item so retrying later cannot succeed. */
export function isPermanentOutboxError(error: unknown): boolean {
  return PERMANENT_OUTBOX_ERRORS.has(toAppError(error).key);
}
