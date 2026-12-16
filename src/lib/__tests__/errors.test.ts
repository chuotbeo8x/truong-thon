import { householdSchema } from '@/core';
import viErrors from '@/locales/vi/errors.json';

import { isPermanentOutboxError, toAppError } from '../errors';

describe('toAppError', () => {
  it('turns database words into screen keys', () => {
    expect(toAppError({ message: 'collection_locked' }).key).toBe('collectionLocked');
    expect(toAppError({ message: 'sign_in_cancelled' }).key).toBe('signInCancelled');
    expect(toAppError({ message: 'duplicate key value violates unique constraint "households_house_no"' }).key).toBe(
      'duplicateHouseNo',
    );
    expect(toAppError(new Error('Failed to fetch')).key).toBe('network');
    expect(toAppError(new Error('503 Service Unavailable')).key).toBe('network');
    expect(toAppError(new Error('AbortError: request aborted')).key).toBe('network');
    expect(toAppError({ code: 'functions/unavailable', message: 'unavailable' }).key).toBe('network');
    expect(toAppError({ code: 'auth/popup-closed-by-user', message: 'cancelled' }).key).toBe('signInCancelled');
    expect(toAppError({ code: 'functions/unauthenticated', message: 'unauthenticated' }).key).toBe('notSignedIn');
    expect(toAppError('???').key).toBe('unknown');
  });

  it('keeps form field messages', () => {
    const result = householdSchema.safeParse({ houseNo: '', phone: '', proxyPhone: '' });
    expect(toAppError(result.error)).toEqual({ key: 'invalidInput', fields: { houseNo: 'validation.required' } });
  });

  it('has a sentence for every key', () => {
    const keys = [
      'network',
      'notSignedIn',
      'signInCancelled',
      'leaderOnly',
      'collectionLocked',
      'limitHouseholds',
      'limitHelpers',
      'limitGroups',
      'limitPhotos',
      'limitMeterTemplates',
      'limitRosters',
      'notAHelper',
      'invitationInvalid',
      'confirmNameMismatch',
      'duplicateHouseNo',
      'alreadyRecorded',
      'notFound',
      'invalidInput',
      'unknown',
    ] as const;
    for (const key of keys) expect(typeof viErrors[key]).toBe('string');
  });
});

describe('isPermanentOutboxError', () => {
  it('marks domain rejections permanent and transient/auth/unknown errors retryable', () => {
    expect(isPermanentOutboxError(new Error('collection_locked'))).toBe(true);
    expect(isPermanentOutboxError(new Error('payments_one_per_household'))).toBe(true);
    expect(isPermanentOutboxError(new Error('not_found'))).toBe(true);
    expect(isPermanentOutboxError(new Error('limit_photos'))).toBe(true);

    expect(isPermanentOutboxError(new Error('not_signed_in'))).toBe(false);
    expect(isPermanentOutboxError(new Error('Failed to fetch'))).toBe(false);
    expect(isPermanentOutboxError(new Error('503 Service Unavailable'))).toBe(false);
    expect(isPermanentOutboxError('???')).toBe(false);
  });
});

describe('core error codes have sentences', () => {
  it('covers Excel import codes', () => {
    const codes = [
      'missingHouseNo',
      'houseNoTooLong',
      'nameTooLong',
      'invalidPhone',
      'invalidProxyPhone',
      'duplicateInPaste',
    ];
    for (const code of codes) expect(viErrors.import).toHaveProperty(code);
  });
});
