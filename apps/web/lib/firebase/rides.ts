'use client';

import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseFirestore, isFirebaseConfigured } from './client';
import type { RideListing, RideIntent } from '@bits/shared';
import { campusFromEmail, nameFromEmail } from '@bits/shared';

/**
 * Everything that touches Firestore lives here.
 *
 * Documents store `departAt` and `createdAt` as ISO strings rather than
 * Timestamps: they sort lexicographically, they survive JSON, and the shared Zod
 * schemas already speak ISO. That keeps one shape across web, rules and any
 * future edge function.
 *
 * Every function no-ops (or throws a readable error) when Firebase is not
 * configured, so the UI can say "not connected" instead of crashing.
 */

export interface RideDoc extends Omit<RideListing, 'departAt' | 'createdAt'> {
  departAt: string;
  createdAt: string;
  hostCampus?: string | null;
  riderIds: string[];
}

export interface StudentProfile {
  uid: string;
  displayName: string;
  email: string;
  campus: string | null;
  photoURL: string | null;
  hostel: string | null;
  pickupPoint: string | null;
  ridesCompleted: number;
  noShows: number;
  tourSeenAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

function db() {
  return getFirebaseFirestore();
}

function requireDb() {
  const firestore = db();
  if (!firestore) throw new Error('Firebase is not configured.');
  return firestore;
}

function toRide(id: string, data: Record<string, unknown>): RideDoc {
  const riderIds = Array.isArray(data.riderIds) ? (data.riderIds as string[]) : [];
  return {
    id,
    hostId: String(data.hostId ?? ''),
    hostName: String(data.hostName ?? 'Student'),
    hostHostel: data.hostHostel ? String(data.hostHostel) : undefined,
    hostCampus: data.hostCampus ? String(data.hostCampus) : null,
    origin: String(data.origin ?? ''),
    destination: String(data.destination ?? ''),
    direction: (data.direction as RideDoc['direction']) ?? 'FROM_PILANI',
    departAt: String(data.departAt ?? ''),
    flexWindowMinutes: Number(data.flexWindowMinutes ?? 0),
    vehicle: (data.vehicle as RideDoc['vehicle']) ?? 'SU_CAB',
    totalSeats: Number(data.totalSeats ?? 1),
    seatsTaken: Number(data.seatsTaken ?? 0),
    totalFare: Number(data.totalFare ?? 0),
    luggageCapacity: Number(data.luggageCapacity ?? 0),
    status: (data.status as RideDoc['status']) ?? 'OPEN',
    createdAt: String(data.createdAt ?? ''),
    notes: data.notes ? String(data.notes) : undefined,
    riderIds,
  };
}

/* ---------------------------------------------------------------- reads */

export function subscribeOpenRides(
  onChange: (rides: RideDoc[]) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  const firestore = db();
  if (!firestore) {
    onChange([]);
    return () => {};
  }
  const ridesQuery = query(collection(firestore, 'rides'), where('status', '==', 'OPEN'));
  return onSnapshot(
    ridesQuery,
    (snapshot) => {
      const rides = snapshot.docs
        .map((entry) => toRide(entry.id, entry.data()))
        .sort((a, b) => a.departAt.localeCompare(b.departAt));
      onChange(rides);
    },
    (error) => onError?.(error.message),
  );
}

export function subscribeMyRides(
  uid: string,
  onChange: (rides: RideDoc[]) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  const firestore = db();
  if (!firestore || !uid) {
    onChange([]);
    return () => {};
  }

  let hosted: RideDoc[] = [];
  let joined: RideDoc[] = [];
  const emit = () => {
    const seen = new Set<string>();
    const merged: RideDoc[] = [];
    for (const ride of [...hosted, ...joined]) {
      if (seen.has(ride.id)) continue;
      seen.add(ride.id);
      merged.push(ride);
    }
    merged.sort((a, b) => a.departAt.localeCompare(b.departAt));
    onChange(merged);
  };

  const unsubHost = onSnapshot(
    query(collection(firestore, 'rides'), where('hostId', '==', uid)),
    (snapshot) => {
      hosted = snapshot.docs.map((entry) => toRide(entry.id, entry.data()));
      emit();
    },
    (error) => onError?.(error.message),
  );

  const unsubJoined = onSnapshot(
    query(collection(firestore, 'rides'), where('riderIds', 'array-contains', uid)),
    (snapshot) => {
      joined = snapshot.docs.map((entry) => toRide(entry.id, entry.data()));
      emit();
    },
    (error) => onError?.(error.message),
  );

  return () => {
    unsubHost();
    unsubJoined();
  };
}

export function subscribeMyProfile(
  uid: string,
  onChange: (profile: StudentProfile | null) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  const firestore = db();
  if (!firestore || !uid) {
    onChange(null);
    return () => {};
  }
  return onSnapshot(
    doc(firestore, 'users', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange(null);
        return;
      }
      const data = snapshot.data();
      onChange({
        uid,
        displayName: String(data.displayName ?? ''),
        email: String(data.email ?? ''),
        campus: data.campus ? String(data.campus) : null,
        photoURL: data.photoURL ? String(data.photoURL) : null,
        hostel: data.hostel ? String(data.hostel) : null,
        pickupPoint: data.pickupPoint ? String(data.pickupPoint) : null,
        ridesCompleted: Number(data.ridesCompleted ?? 0),
        noShows: Number(data.noShows ?? 0),
        createdAt: String(data.createdAt ?? ''),
        updatedAt: String(data.updatedAt ?? ''),
      });
    },
    (error) => onError?.(error.message),
  );
}

/* ---------------------------------------------------------------- writes */

/** Creates or refreshes `users/{uid}` from the verified Google account. */
export async function ensureStudentProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<void> {
  const firestore = db();
  if (!firestore || !user.email) return;

  const campus = campusFromEmail(user.email);
  const now = new Date().toISOString();
  await setDoc(
    doc(firestore, 'users', user.uid),
    {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName?.trim() || nameFromEmail(user.email),
      campus: campus?.id ?? null,
      photoURL: user.photoURL ?? null,
      updatedAt: now,
    },
    { merge: true },
  );
}

export async function markTourSeen(uid: string): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'users', uid), {
    tourSeenAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

export async function updateStudentProfile(
  uid: string,
  patch: { displayName?: string; hostel?: string; pickupPoint?: string },
): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'users', uid), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function publishRide(
  intent: RideIntent,
  host: {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL?: string | null;
  },
  extra: { totalFare: number; luggageCapacity: number; notes?: string },
): Promise<string> {
  const firestore = requireDb();

  // The rules compare hostName with the profile document. Create it first so the
  // two can never disagree — this is what produced "Missing or insufficient
  // permissions" on a first publish.
  await ensureStudentProfile({ ...host, photoURL: host.photoURL ?? null }).catch(() => undefined);

  const campus = campusFromEmail(host.email);
  const now = new Date().toISOString();

  const docRef = await addDoc(collection(firestore, 'rides'), {
    hostId: host.uid,
    hostName: host.displayName?.trim() || nameFromEmail(host.email),
    hostCampus: campus?.id ?? null,
    origin: intent.origin,
    destination: intent.destination,
    direction: intent.direction,
    departAt: intent.targetTime,
    flexWindowMinutes: intent.flexWindowMinutes,
    vehicle: intent.vehiclePreference,
    totalSeats: intent.seatsAvailable ?? 4,
    seatsTaken: 0,
    totalFare: extra.totalFare,
    luggageCapacity: extra.luggageCapacity,
    status: 'OPEN',
    notes: extra.notes ?? intent.notes ?? '',
    riderIds: [] as string[],
    createdAt: now,
    updatedAt: now,
  });
  return docRef.id;
}

export async function joinRide(rideId: string, uid: string): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'rides', rideId), {
    riderIds: arrayUnion(uid),
    seatsTaken: increment(1),
    updatedAt: new Date().toISOString(),
  });
}

export async function leaveRide(rideId: string, uid: string): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'rides', rideId), {
    riderIds: arrayRemove(uid),
    seatsTaken: increment(-1),
    updatedAt: new Date().toISOString(),
  });
}

export async function cancelRide(rideId: string): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, 'rides', rideId));
}

export { isFirebaseConfigured };
