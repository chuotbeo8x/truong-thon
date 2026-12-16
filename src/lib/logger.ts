/**
 * The one place that writes logs. Never pass names, phone numbers or house details.
 * Error reporting (Sentry) plugs in here before release.
 */
type Context = Record<string, unknown>;

/* eslint-disable no-console -- this file is the single wrapper around console */
export const logger = {
  info(event: string, context?: Context) {
    if (__DEV__) console.info(event, context ?? {});
  },
  warn(event: string, context?: Context) {
    console.warn(event, context ?? {});
  },
  error(event: string, context?: Context) {
    console.error(event, context ?? {});
  },
};
/* eslint-enable no-console */
