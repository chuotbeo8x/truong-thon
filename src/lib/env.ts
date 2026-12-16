import { z } from 'zod';

const firebaseEnvSchema = z.object({
  apiKey: z.string().min(10),
  authDomain: z.string().min(4),
  projectId: z.string().min(3),
  storageBucket: z.string().min(4),
  messagingSenderId: z.string().min(4),
  appId: z.string().min(10),
  vapidKey: z.string().optional(),
  useEmulator: z.boolean(),
});

const webUrlSchema = z
  .url()
  .refine((value) => /^https?:\/\//i.test(value))
  .transform((value) => value.replace(/\/+$/, ''));

export type FirebaseEnv = z.infer<typeof firebaseEnvSchema>;

/** Public Firebase client configuration bundled into web/native builds. Null runs Demo mode. */
export function readEnv(): FirebaseEnv | null {
  const result = firebaseEnvSchema.safeParse({
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim(),
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim(),
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim(),
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim(),
    vapidKey: process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY?.trim() || undefined,
    useEmulator: process.env.EXPO_PUBLIC_FIREBASE_USE_EMULATOR?.trim() === 'true',
  });
  return result.success ? result.data : null;
}

/** Public web address used when sharing household/invite links from native apps or custom hosts. */
export function readWebUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_WEB_URL?.trim();
  if (!raw) return null;
  const result = webUrlSchema.safeParse(raw);
  return result.success ? result.data : null;
}
