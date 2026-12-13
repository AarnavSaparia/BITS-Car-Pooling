'use client';

import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import { getFirebaseApp } from './client';

/**
 * App Check.
 *
 * Proves the request comes from your real app, not a script holding a stolen ID
 * token. Inert until `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` is set — then it attaches
 * a token to every Firebase call. Enforcement is switched on in the Firebase
 * console (App Check → Firestore / Storage → Enforced), which is the step that
 * actually blocks anything; this file only starts the attestation.
 */

let appCheck: AppCheck | null = null;

export const isAppCheckConfigured = Boolean(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY);

export function initAppCheck(): AppCheck | null {
  if (appCheck) return appCheck;
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
  const app = getFirebaseApp();
  if (!siteKey || !app) return null;

  try {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    return appCheck;
  } catch {
    // A blocked reCAPTCHA must not break sign-in.
    return null;
  }
}
