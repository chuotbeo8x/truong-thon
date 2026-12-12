import { ZodError } from 'zod';

/** Every error the screens show is one of these keys in locales/<lang>/errors.json. */
export type AppErrorKey =
  | 'network'
  | 'notSignedIn'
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

// Words raised by the database (supabase/migrations) -> screen messages.
const DATABASE_CODES: Record<string, AppErrorKey> = {
  not_signed_in: 'notSignedIn',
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

function fromMessage(message: string): AppErrorKey | null {
  for (const [code, key] of Object.entries(DATABASE_CODES)) {
    if (message.includes(code)) return key;
  }
  if (/network|fetch failed|failed to fetch|timeout/i.test(message)) return 'network';
  return null;
}

export function toAppError(error: unknown): AppError {
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join('.')] = issue.message;
    return { key: 'invalidInput', fields };
  }
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : '';
  return { key: fromMessage(message) ?? 'unknown' };
}
