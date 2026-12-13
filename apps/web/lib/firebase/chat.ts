'use client';

import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseFirestore } from './client';

/**
 * Per-ride chat.
 *
 * One subcollection per ride (`rides/{rideId}/messages`), read live, capped at
 * the last 60 messages. Students in the same ride talk here instead of leaking
 * phone numbers into a WhatsApp group.
 */

export interface RideMessage {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  at: number;
}

export function subscribeRideChat(
  rideId: string,
  onChange: (messages: RideMessage[]) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  const db = getFirebaseFirestore();
  if (!db || !rideId) {
    onChange([]);
    return () => {};
  }

  const chatQuery = query(
    collection(db, 'rides', rideId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60),
  );

  return onSnapshot(
    chatQuery,
    (snapshot) => {
      const messages = snapshot.docs.map((entry) => {
        const data = entry.data();
        const stamp = data.createdAt as { toMillis?: () => number } | null;
        return {
          id: entry.id,
          authorId: String(data.authorId ?? ''),
          authorName: String(data.authorName ?? 'Student'),
          text: String(data.text ?? ''),
          // serverTimestamp() is null for a beat after the local write.
          at: typeof stamp?.toMillis === 'function' ? stamp.toMillis() : Date.now(),
        };
      });
      onChange(messages);
    },
    (error) => onError?.(error.message),
  );
}

export async function sendRideMessage(
  rideId: string,
  author: { uid: string; name: string },
  text: string,
): Promise<void> {
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Not connected.');
  const clean = text.trim().slice(0, 500);
  if (!clean) return;

  await addDoc(collection(db, 'rides', rideId, 'messages'), {
    authorId: author.uid,
    authorName: author.name,
    text: clean,
    createdAt: serverTimestamp(),
  });
}
