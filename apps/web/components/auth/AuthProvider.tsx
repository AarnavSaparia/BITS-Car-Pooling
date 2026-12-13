'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase/client';
import { userFacing } from '@/lib/errors';
import {
  ALLOWED_DOMAINS,
  PRIMARY_DOMAIN,
  domainRejectionMessage,
  isAllowedEmail,
  isOwnerEmail,
} from '@/lib/auth/domain';
import { DEMO_SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from '@/lib/auth/constants';
import { ensureStudentProfile } from '@/lib/firebase/rides';
import { initAppCheck } from '@/lib/firebase/appcheck';

/**
 * Auth state for the whole app.
 *
 * Two layers, deliberately:
 *   1. Firebase proves *who* you are (Google popup, campus domain only).
 *   2. `/api/auth/session` turns that ID token into an HttpOnly cookie, which is
 *      what the middleware gates on.
 *
 * In demo mode (no Admin credentials) step 2 returns 503, and the provider falls
 * back to a non-HttpOnly marker cookie plus a client-side gate. That fallback is
 * visible in the UI — it is not meant to be deployed.
 */

export type SessionMode = 'unknown' | 'admin' | 'demo' | 'anonymous';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  mode: SessionMode;
  role: 'admin' | 'member';
  error: string | null;
  configured: boolean;
  signIn: () => Promise<{ ok: boolean; next?: string }>;
  signOut: () => Promise<void>;
  continueInDemoMode: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function setDemoCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_SESSION_COOKIE}=1; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; samesite=lax`;
}

function clearDemoCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<SessionMode>('unknown');
  const [role, setRole] = useState<'admin' | 'member'>('member');
  const [error, setError] = useState<string | null>(null);

  // Read the server's view of the session once, on mount.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data: { mode?: SessionMode; role?: 'admin' | 'member' }) => {
        if (cancelled) return;
        setMode(data.mode ?? 'anonymous');
        setRole(data.role ?? 'member');
      })
      .catch(() => {
        if (!cancelled) setMode('anonymous');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // App Check must start before the first Firebase call.
  useEffect(() => {
    initAppCheck();
  }, []);

  // Firebase's own view, which is what makes the UI reactive.
  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
      // Mirror the verified Google account into users/{uid} so the profile,
      // campus and stats survive a refresh and are readable by the admin view.
      if (nextUser) {
        void ensureStudentProfile({
          uid: nextUser.uid,
          email: nextUser.email,
          displayName: nextUser.displayName,
          photoURL: nextUser.photoURL,
        }).catch(() => undefined);
      }
    });
    return unsubscribe;
  }, []);

  const completeSignIn = useCallback(
    async (signedIn: User): Promise<{ ok: boolean; next?: string }> => {
      const auth = getFirebaseAuth();
      if (!isAllowedEmail(signedIn.email)) {
        if (auth) await firebaseSignOut(auth);
        setError(domainRejectionMessage(signedIn.email));
        return { ok: false };
      }

      const idToken = await signedIn.getIdToken(true);
      const csrf = document.cookie
        .split('; ')
        .find((entry) => entry.startsWith('__csrf='))
        ?.slice('__csrf='.length);
      if (!csrf) await fetch('/api/auth/session', { cache: 'no-store' });

      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf ?? '' },
        body: JSON.stringify({ idToken }),
      });

      if (response.ok) {
        const data = (await response.json()) as { mode: SessionMode; role: 'admin' | 'member' };
        setMode(data.mode);
        setRole(data.role);
        return { ok: true, next: data.role === 'admin' ? '/admin' : '/app' };
      }

      if (response.status === 503) {
        setDemoCookie();
        setMode('demo');
        return { ok: true, next: '/app' };
      }

      const failure = (await response.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        reason?: string;
      };
      const detail = [failure.error, failure.reason].filter(Boolean).join(' \u00b7 ');
      console.warn('[auth] session refused:', detail || response.status);
      setError(
        failure.message
          ? `${failure.message}${detail ? ` (${detail})` : ''}`
          : userFacing('sign_in_failed').message,
      );
      return { ok: false };
    },
    [],
  );

  const prefersRedirect = () =>
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod|Mobile|Silk|Opera Mini/i.test(navigator.userAgent);

  const signIn = useCallback(async () => {
    setError(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      console.warn('[auth] sign-in attempted with no Firebase config');
      setError(userFacing('sign_in_unavailable').message);
      return { ok: false };
    }

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account',
        ...(ALLOWED_DOMAINS.length === 1 ? { hd: PRIMARY_DOMAIN } : {}),
      });

      if (prefersRedirect()) {
        await signInWithRedirect(auth, provider);
        return { ok: true };
      }

      const credential = await signInWithPopup(auth, provider);
      return await completeSignIn(credential.user);
    } catch (cause) {
      const code = (cause as { code?: string }).code ?? '';

      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, new GoogleAuthProvider());
          return { ok: true };
        } catch {
          /* fall through */
        }
      }

      const message =
        code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
          ? 'Sign-in was cancelled.'
          : code === 'auth/unauthorized-domain'
            ? 'This domain is not authorised for sign-in yet.'
            : `${userFacing('sign_in_failed').message}${code ? ` (${code})` : ''}`;
      if (code) console.warn('[auth] sign-in error:', code);
      setError(message);
      return { ok: false };
    }
  }, [completeSignIn]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    let cancelled = false;
    getRedirectResult(auth)
      .then(async (result) => {
        if (!result?.user || cancelled) return;
        const outcome = await completeSignIn(result.user);
        if (outcome.ok && outcome.next) window.location.replace(outcome.next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [completeSignIn]);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (auth) await firebaseSignOut(auth);
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => undefined);
    clearDemoCookie();
    setUser(null);
    setMode('anonymous');
    setRole('member');
    // Leave the signed-in surface entirely. Staying on /app leaves a dead page
    // behind Firestore permission errors.
    window.location.href = '/';
  }, []);

  const continueInDemoMode = useCallback(() => {
    setDemoCookie();
    setMode('demo');
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      mode,
      role,
      error,
      configured: isFirebaseConfigured,
      signIn,
      signOut,
      continueInDemoMode,
      clearError,
    }),
    [user, loading, mode, role, error, signIn, signOut, continueInDemoMode, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
