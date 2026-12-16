/**
 * The one place that writes logs. Never pass names, phone numbers or house details.
 * An error sink (e.g. Crashlytics / Sentry) can plug in via setLoggerSink.
 */
type Context = Record<string, unknown>;
export type LogLevel = 'info' | 'warn' | 'error';
export type LoggerSink = (level: LogLevel, event: string, context: Context) => void;

const PII_KEYS = new Set(['name', 'displayName', 'accountName', 'phone', 'proxyPhone', 'lastFour', 'token', 'email']);

let customSink: LoggerSink | null = null;

export function setLoggerSink(sink: LoggerSink | null) {
  customSink = sink;
}

export function sanitizeLogContext(context?: Context): Context {
  if (!context) return {};
  const clean: Context = {};
  for (const [key, value] of Object.entries(context)) {
    if (PII_KEYS.has(key)) continue;
    if (value instanceof Error) {
      clean[key] = { name: value.name, message: value.message };
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/* eslint-disable no-console -- this file is the single wrapper around console */
export const logger = {
  info(event: string, context?: Context) {
    const clean = sanitizeLogContext(context);
    if (__DEV__) console.info(event, clean);
    customSink?.('info', event, clean);
  },
  warn(event: string, context?: Context) {
    const clean = sanitizeLogContext(context);
    console.warn(event, clean);
    customSink?.('warn', event, clean);
  },
  error(event: string, context?: Context) {
    const clean = sanitizeLogContext(context);
    console.error(event, clean);
    customSink?.('error', event, clean);
  },
};
/* eslint-enable no-console */
