import { householdSchema } from '@/core';
import viErrors from '@/locales/vi/errors.json';

import { toAppError } from '../errors';

describe('toAppError', () => {
  it('turns database words into screen keys', () => {
    expect(toAppError({ message: 'collection_locked' }).key).toBe('collectionLocked');
    expect(toAppError({ message: 'duplicate key value violates unique constraint "households_house_no"' }).key).toBe(
      'duplicateHouseNo',
    );
    expect(toAppError(new Error('Failed to fetch')).key).toBe('network');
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
