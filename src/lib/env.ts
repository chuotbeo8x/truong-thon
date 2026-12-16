import { z } from 'zod';

const envSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.url(),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
});

const webUrlSchema = z
  .url()
  .refine((value) => /^https?:\/\//i.test(value))
  .transform((value) => value.replace(/\/+$/, ''));

export type Env = z.infer<typeof envSchema>;

/** Public settings only (they ship inside the app). Null until a Supabase project is set up. */
export function readEnv(): Env | null {
  const result = envSchema.safeParse({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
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
