import type { SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

/**
 * Google sign-in. On the web the page goes to Google and comes back signed in
 * (src/lib/supabase.ts reads the answer from the address). On a phone a browser
 * sheet opens and hands the answer back to the app.
 */
export async function signInWithGoogle(db: SupabaseClient): Promise<void> {
  if (Platform.OS === 'web') {
    const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
    const redirectTo = `${window.location.origin}${base}/`;
    const { error } = await db.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) throw new Error(error.message);
    // The page is leaving for Google; nothing after this runs.
    return new Promise<void>(() => undefined);
  }

  const redirectTo = Linking.createURL('auth');
  const { data, error } = await db.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw new Error(error.message);
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') throw new Error('sign_in_cancelled');
  const code = Linking.parse(result.url).queryParams?.code;
  if (typeof code !== 'string') throw new Error('sign_in_cancelled');
  const exchange = await db.auth.exchangeCodeForSession(code);
  if (exchange.error) throw new Error(exchange.error.message);
}
