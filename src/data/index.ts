import { createDemoSource } from './demo/demo-source';
import type { DataSource } from './source';

export type * from './types';
export type { DataSource } from './source';

/**
 * The one switch between sample data and the group's own server. Until the server is installed,
 * every screen runs on the sample group "Tập thể Thanh Niên Xung Kích".
 */
export const data: DataSource = createDemoSource();

/** Slug of the sample group, used by the start screen's link to the public page. */
export const DEMO_SLUG = 'tnxk';

/** A sample group the person was taken off as a helper, to show what they see when they open it. */
export { REMOVED_SAMPLE_ID } from './demo/seed';

/** True while the app runs on sample data: pages show a "sample data" line and QR codes a do-not-pay warning. */
export const IS_DEMO = data.kind === 'demo';
