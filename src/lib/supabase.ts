import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { readEnv } from './env';

let client: SupabaseClient | null = null;

/** The one Supabase client. Only src/data/supabase calls it. Null when .env names no server. */
export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  const env = readEnv();
  if (!env) return null;
  client = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY, {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: Platform.OS === 'web',
      // The sign-in answer comes back as a one-time code (src/data/supabase/sign-in.ts).
      flowType: 'pkce',
    },
  });
  return client;
}
