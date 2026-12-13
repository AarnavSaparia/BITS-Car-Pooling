'use client';

import { collection, limit, onSnapshot, orderBy, query, type Unsubscribe } from 'firebase/firestore';
import { getFirebaseFirestore } from './client';

/**
 * In-app notices.
 *
 * Two sources, one list: campus-wide announcements written by an admin, and
 * per-student notices written into their own subcollection. Both are realtime,
 * so a message sent from the console lands on an open tab without a refresh.
 */

export interface Notice {
  id: string;
  title: string;
  body: string;
  at: number;
  from: string;
}

function toNotice(id: string, data: Record<string, unknown>): Notice {
  const stamp = data.createdAt as { toMillis?: () => number } | string | null;
  const at =
    typeof stamp === 'object' && stamp !== null && typeof stamp.toMillis === 'function'
      ? stamp.toMillis()
      : Date.parse(String(stamp ?? '')) || Date.now();

  return {
    id,
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    at,
    from: String(data.from ?? ''),
  };
}

export function subscribeAnnouncements(
  onChange: (notices: Notice[]) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  const db = getFirebaseFirestore();
  if (!db) {
    onChange([]);
    return () => {};
  }

  // Ordered read first; if that is refused (missing index, rules not deployed)
  // fall back to an unordered read and sort here, so the bell still works.
  let stop = onSnapshot(
    query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(15)),
    (snapshot) => onChange(snapshot.docs.map((entry) => toNotice(entry.id, entry.data()))),
    () => {
      stop();
      stop = onSnapshot(
        query(collection(db, 'announcements'), limit(15)),
        (snapshot) => {
          const notices = snapshot.docs
            .map((entry) => toNotice(entry.id, entry.data()))
            .sort((a, b) => b.at - a.at);
          onChange(notices);
        },
        (error) => {
          onError?.(error.message);
          onChange([]);
        },
      );
    },
  );

  return () => stop();
}

export function subscribeMyNotices(uid: string, onChange: (notices: Notice[]) => void): Unsubscribe {
  const db = getFirebaseFirestore();
  if (!db || !uid) {
    onChange([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(15)),
    (snapshot) => onChange(snapshot.docs.map((entry) => toNotice(entry.id, entry.data()))),
    () => onChange([]),
  );
}
