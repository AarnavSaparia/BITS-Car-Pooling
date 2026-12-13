/**
 * Firebase client SDK — browser only.
 *
 * Every value here is public by design (they identify the project, they do not
 * authorise anything). Authorisation lives in `firestore.rules` /
 * `storage.rules`, never in these values. Nothing is initialised until a
 * component actually asks for it, so a build with no `.env.local` still runs.
 */

import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const env = (value: string | undefined): string => (value ?? '').trim();

const config: FirebaseOptions = {
  apiKey: env(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  authDomain: env(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: env(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: env(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: env(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: env(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
};

export const isFirebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);

export const firebaseProjectId = config.projectId ?? null;
export const firebaseStorageBucket = config.storageBucket ?? null;

export function getFirebaseApp(): FirebaseApp | null {
  return app();
}

function app(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  const existing = getApps();
  if (existing.length > 0) return existing[0] ?? null;
  return initializeApp(config);
}

export function getFirebaseAuth(): Auth | null {
  const instance = app();
  return instance ? getAuth(instance) : null;
}

export function getFirebaseStorage(): FirebaseStorage | null {
  const instance = app();
  return instance ? getStorage(instance) : null;
}

export function getFirebaseFirestore(): Firestore | null {
  const instance = app();
  return instance ? getFirestore(instance) : null;
}
