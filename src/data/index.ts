import { getFirebase } from '@/lib/firebase';

import { createDemoSource } from './demo/demo-source';
import { createFirebaseSource } from './firebase/firebase-source';
import type { DataSource } from './source';

export type * from './types';
export type { DataSource } from './source';

function pickSource(): DataSource {
  // EXPO_PUBLIC_DATA=demo keeps the trial build on the sample group even when .env names a Firebase project.
  if (process.env.EXPO_PUBLIC_DATA === 'demo') return createDemoSource();
  const firebase = getFirebase();
  return firebase ? createFirebaseSource(firebase) : createDemoSource();
}

/**
 * The one switch between sample data and Firebase. With no Firebase env configured,
 * every screen runs on the sample group "Tập thể Thanh Niên Xung Kích".
 */
export const data: DataSource = pickSource();

/** Slug of the sample group, used by the start screen's link to the public page. */
export const DEMO_SLUG = 'tnxk';

/** A sample group the person was taken off as a helper, to show what they see when they open it. */
export { REMOVED_SAMPLE_ID } from './demo/seed';

/** True while the app runs on sample data: pages show a "sample data" line and QR codes a do-not-pay warning. */
export const IS_DEMO = data.kind === 'demo';
