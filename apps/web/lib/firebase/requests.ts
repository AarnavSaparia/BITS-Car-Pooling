'use client';

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseFirestore } from './client';

/**
 * Ride requests — the reverse flow.
 *
 * Until now only a host could start anything, which is backwards: the student
 * hunting for a cab at 11pm had nowhere to put that. A request says "I need a
 * seat", and hosts scanning the board can answer it.
 */

export interface RideRequestDoc {
  id: string;
  uid: string;
  name: string;
  campus: string | null;
  origin: string;
  destination: string;
  departAt: string;
  flexWindowMinutes: number;
  seats: number;
  budget: number | null;
  notes: string;
  status: 'OPEN' | 'MATCHED' | 'CLOSED';
  createdAt: string;
}

function toRequest(id: string, data: Record<string, unknown>): RideRequestDoc {
  return {
    id,
    uid: String(data.uid ?? ''),
    name: String(data.name ?? 'Student'),
    campus: data.campus ? String(data.campus) : null,
    origin: String(data.origin ?? ''),
    destination: String(data.destination ?? ''),
    departAt: String(data.departAt ?? ''),
    flexWindowMinutes: Number(data.flexWindowMinutes ?? 60),
    seats: Number(data.seats ?? 1),
    budget: typeof data.budget === 'number' ? data.budget : null,
    notes: String(data.notes ?? ''),
    status: (data.status as RideRequestDoc['status']) ?? 'OPEN',
    createdAt: String(data.createdAt ?? ''),
  };
}

export function subscribeOpenRequests(
  onChange: (requests: RideRequestDoc[]) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  const db = getFirebaseFirestore();
  if (!db) {
    onChange([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'rideRequests'), where('status', '==', 'OPEN')),
    (snapshot) => {
      const rows = snapshot.docs
        .map((entry) => toRequest(entry.id, entry.data()))
        .sort((a, b) => a.departAt.localeCompare(b.departAt));
      onChange(rows);
    },
    (error) => onError?.(error.message),
  );
}

export async function createRequest(
  me: { uid: string; name: string; campus: string | null },
  input: {
    origin: string;
    destination: string;
    departAt: string;
    flexWindowMinutes: number;
    seats: number;
    budget: number | null;
    notes: string;
  },
): Promise<string> {
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Not connected.');
  const now = new Date().toISOString();
  const ref = await addDoc(collection(db, 'rideRequests'), {
    uid: me.uid,
    name: me.name,
    campus: me.campus,
    origin: input.origin.trim(),
    destination: input.destination.trim(),
    departAt: input.departAt,
    flexWindowMinutes: Math.max(0, Math.min(240, Math.round(input.flexWindowMinutes))),
    seats: Math.max(1, Math.min(4, Math.round(input.seats))),
    budget: input.budget,
    notes: input.notes.slice(0, 280),
    status: 'OPEN',
    createdAt: now,
  });
  return ref.id;
}

export async function closeRequest(requestId: string): Promise<void> {
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Not connected.');
  await updateDoc(doc(db, 'rideRequests', requestId), { status: 'CLOSED' });
}

export async function deleteRequest(requestId: string): Promise<void> {
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Not connected.');
  await deleteDoc(doc(db, 'rideRequests', requestId));
}
