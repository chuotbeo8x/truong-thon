import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
} from 'firebase/auth';

import { logger } from '@/lib/logger';

let redirectHandled = false;

/** Settles any pending OAuth redirect result once on web startup. */
export async function settleGoogleRedirect(auth: Auth): Promise<void> {
  if (redirectHandled) return;
  redirectHandled = true;
  try {
    await getRedirectResult(auth);
  } catch (error) {
    logger.warn('auth.redirect_result_failed', { error });
  }
}

/** Signs in with Google via Firebase Auth (popup first, falling back to full-page redirect if blocked). */
export async function signInWithGoogle(auth: Auth): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('sign_in_cancelled');
    }
    throw error;
  }
}
