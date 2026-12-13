import 'server-only';
import { getAdminAuth, getAdminFirestore } from '@/lib/firebase/admin';
import type { AdminIdentity } from './guard';

/**
 * The admin's powers, in one place.
 *
 * Everything here runs with the Admin SDK, which bypasses security rules — so
 * each function (a) is only reachable from a route that called `requireAdmin`,
 * (b) writes an audit entry naming the actor, and (c) validates its own input.
 *
 * Powers implemented:
 *   - removeUser      delete the Auth account, the profile, hosted rides, and
 *                     pull the uid out of every ride they joined
 *   - preProvision    add a student before they ever sign in (profile stub keyed
 *                     by email, copied to their real uid on first login)
 *   - createRideFor   post a ride on behalf of any student
 *   - announce        message every student, or one
 *   - listUsers       the roster, from Firebase Auth
 */

export interface AuditEntry {
  actor: string;
  action: string;
  target?: string;
  detail?: string;
}

async function audit(entry: AuditEntry): Promise<void> {
  const db = getAdminFirestore();
  if (!db) return;
  await db
    .collection('auditLog')
    .add({ ...entry, at: new Date().toISOString() })
    .catch(() => undefined);
}

/* ------------------------------------------------------------------ users */

export interface AdminUserRow {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  disabled: boolean;
  lastSignIn: string | null;
  campus: string | null;
  hostel: string | null;
  ridesHosted: number;
}

export async function listUsers(limit = 100): Promise<AdminUserRow[]> {
  const auth = getAdminAuth();
  const db = getAdminFirestore();
  if (!auth) throw new Error('Admin SDK unavailable.');

  const result = await auth.listUsers(Math.min(Math.max(limit, 1), 1000));
  const rows: AdminUserRow[] = [];

  for (const user of result.users) {
    const profile = db ? await db.collection('users').doc(user.uid).get() : null;
    const data = profile?.data() ?? {};
    rows.push({
      uid: user.uid,
      email: user.email ?? null,
      displayName: user.displayName ?? (data.displayName as string) ?? null,
      photoURL: user.photoURL ?? null,
      disabled: user.disabled,
      lastSignIn: user.metadata.lastSignInTime ?? null,
      campus: (data.campus as string) ?? null,
      hostel: (data.hostel as string) ?? null,
      ridesHosted: Number(data.ridesHosted ?? 0),
    });
  }

  return rows.sort((a, b) => (b.lastSignIn ?? '').localeCompare(a.lastSignIn ?? ''));
}

/** Delete a student: account, profile, hosted rides, and every seat they took. */
export async function removeUser(actor: AdminIdentity, uid: string): Promise<{ removed: string }> {
  const auth = getAdminAuth();
  const db = getAdminFirestore();
  if (!auth || !db) throw new Error('Admin SDK unavailable.');

  const user = await auth.getUser(uid).catch(() => null);

  // Rides they hosted go with them.
  const hosted = await db.collection('rides').where('hostId', '==', uid).get();
  const batch = db.batch();
  hosted.docs.forEach((doc) => batch.delete(doc.ref));

  // Rides they joined: free the seat and drop the uid.
  const joined = await db.collection('rides').where('riderIds', 'array-contains', uid).get();
  joined.docs.forEach((doc) => {
    const data = doc.data();
    batch.update(doc.ref, {
      riderIds: (data.riderIds as string[]).filter((id) => id !== uid),
      seatsTaken: Math.max(0, Number(data.seatsTaken ?? 0) - 1),
      updatedAt: new Date().toISOString(),
    });
  });

  batch.delete(db.collection('users').doc(uid));
  await batch.commit();

  if (user) await auth.deleteUser(uid).catch(() => undefined);

  await audit({
    actor: actor.email,
    action: 'user.removed',
    target: uid,
    detail: user?.email ?? 'account already missing',
  });

  return { removed: uid };
}

export async function setUserDisabled(
  actor: AdminIdentity,
  uid: string,
  disabled: boolean,
): Promise<void> {
  const auth = getAdminAuth();
  if (!auth) throw new Error('Admin SDK unavailable.');
  await auth.updateUser(uid, { disabled });
  await audit({
    actor: actor.email,
    action: disabled ? 'user.suspended' : 'user.restored',
    target: uid,
  });
}

/**
 * "Add a user" before they have ever signed in.
 *
 * A Google account cannot be created from here — only Google can do that. What
 * this does is pre-provision the student: a stub keyed by email, which
 * `ensureStudentProfile` copies onto their real uid the first time they sign in
 * with the campus account. It also reserves their hostel and pickup point.
 */
export async function preProvision(
  actor: AdminIdentity,
  input: { email: string; displayName: string; campus: string; hostel?: string },
): Promise<{ email: string }> {
  const db = getAdminFirestore();
  if (!db) throw new Error('Admin SDK unavailable.');

  const email = input.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('That is not an email address.');

  await db.collection('pendingUsers').doc(email).set({
    email,
    displayName: input.displayName.trim().slice(0, 80),
    campus: input.campus,
    hostel: input.hostel?.trim().slice(0, 60) ?? null,
    createdAt: new Date().toISOString(),
    addedBy: actor.email,
  });

  await audit({ actor: actor.email, action: 'user.preprovisioned', target: email });
  return { email };
}

/* ------------------------------------------------------------------ rides */

export interface AdminRideInput {
  hostUid: string;
  origin: string;
  destination: string;
  departAt: string;
  flexWindowMinutes: number;
  totalSeats: number;
  totalFare: number;
  luggageCapacity: number;
  vehicle: string;
  notes?: string;
}

/** Post a ride on behalf of any student. The ride is attributed to them. */
export async function createRideFor(
  actor: AdminIdentity,
  input: AdminRideInput,
): Promise<{ id: string }> {
  const db = getAdminFirestore();
  const auth = getAdminAuth();
  if (!db || !auth) throw new Error('Admin SDK unavailable.');

  const host = await auth.getUser(input.hostUid).catch(() => null);
  if (!host) throw new Error('That host does not exist.');

  const profile = await db.collection('users').doc(input.hostUid).get();
  const profileData = profile.data() ?? {};

  const now = new Date().toISOString();
  const ref = await db.collection('rides').add({
    hostId: input.hostUid,
    hostName: (profileData.displayName as string) ?? host.displayName ?? host.email ?? 'Student',
    hostCampus: (profileData.campus as string) ?? null,
    origin: input.origin,
    destination: input.destination,
    direction: input.origin.toLowerCase().includes('pilani') ? 'FROM_PILANI' : 'TO_PILANI',
    departAt: input.departAt,
    flexWindowMinutes: Math.max(0, Math.min(240, Math.round(input.flexWindowMinutes))),
    vehicle: input.vehicle,
    totalSeats: Math.max(1, Math.min(6, Math.round(input.totalSeats))),
    seatsTaken: 0,
    totalFare: Math.max(0, Math.min(50000, Math.round(input.totalFare))),
    luggageCapacity: Math.max(0, Math.min(8, Math.round(input.luggageCapacity))),
    status: 'OPEN',
    notes: (input.notes ?? '').slice(0, 280),
    riderIds: [],
    createdAt: now,
    updatedAt: now,
    createdByAdmin: actor.email,
  });

  await audit({
    actor: actor.email,
    action: 'ride.created_for_host',
    target: input.hostUid,
    detail: `${input.origin} → ${input.destination} at ${input.departAt}`,
  });

  return { id: ref.id };
}

export async function deleteRide(actor: AdminIdentity, rideId: string): Promise<void> {
  const db = getAdminFirestore();
  if (!db) throw new Error('Admin SDK unavailable.');
  await db.collection('rides').doc(rideId).delete();
  await audit({ actor: actor.email, action: 'ride.deleted', target: rideId });
}

/* ------------------------------------------------------- self-service delete */

/**
 * A student deleting their own account.
 *
 * Same deletion as `removeUser`, but authorised by the account itself rather
 * than by an admin. Called only from `/api/account/delete`, which has already
 * verified the session cookie.
 */
export async function deleteOwnAccount(uid: string, email: string): Promise<void> {
  const auth = getAdminAuth();
  const db = getAdminFirestore();
  if (!auth || !db) throw new Error('Admin SDK unavailable.');

  const hosted = await db.collection('rides').where('hostId', '==', uid).get();
  const joined = await db.collection('rides').where('riderIds', 'array-contains', uid).get();

  const batch = db.batch();
  hosted.docs.forEach((doc) => batch.delete(doc.ref));
  joined.docs.forEach((doc) => {
    const data = doc.data();
    batch.update(doc.ref, {
      riderIds: (data.riderIds as string[]).filter((id) => id !== uid),
      seatsTaken: Math.max(0, Number(data.seatsTaken ?? 0) - 1),
      updatedAt: new Date().toISOString(),
    });
  });
  batch.delete(db.collection('users').doc(uid));
  await batch.commit();

  await auth.deleteUser(uid).catch(() => undefined);

  await audit({ actor: email, action: 'account.self_deleted', target: uid });
}

/* ---------------------------------------------------------- announcements */

/**
 * Message students in-app.
 *
 * `audience: 'all'` writes one document the app shows to everyone; `'user'`
 * writes into that student's own notifications. There is no email or SMS
 * provider wired up, and this does not pretend otherwise — it is an in-app
 * notice, delivered when the student next opens the app.
 */
export async function announce(
  actor: AdminIdentity,
  input: { audience: 'all' | 'user'; uid?: string; title: string; body: string },
): Promise<{ delivered: 'all' | string }> {
  const db = getAdminFirestore();
  if (!db) throw new Error('Admin SDK unavailable.');

  const payload = {
    title: input.title.trim().slice(0, 80),
    body: input.body.trim().slice(0, 400),
    createdAt: new Date().toISOString(),
    from: actor.email,
    audience: input.audience,
  };
  if (!payload.title || !payload.body) throw new Error('A message needs a title and a body.');

  if (input.audience === 'all') {
    await db.collection('announcements').add(payload);
    await audit({ actor: actor.email, action: 'announcement.all', detail: payload.title });
    return { delivered: 'all' };
  }

  if (!input.uid) throw new Error('Pick a student first.');
  await db.collection('users').doc(input.uid).collection('notifications').add(payload);
  await audit({ actor: actor.email, action: 'announcement.user', target: input.uid, detail: payload.title });
  return { delivered: input.uid };
}

export async function recentAudit(limit = 20) {
  const db = getAdminFirestore();
  if (!db) return [];
  const snapshot = await db
    .collection('auditLog')
    .orderBy('at', 'desc')
    .limit(Math.min(Math.max(limit, 1), 100))
    .get()
    .catch(() => null);
  if (!snapshot) return [];
  return snapshot.docs.map((doc) => doc.data() as AuditEntry & { at: string });
}

/* ------------------------------------------------------------- incidents */

export interface IncidentRow {
  id: string;
  rideId: string | null;
  reporterUid: string;
  reporterEmail: string | null;
  againstUid: string | null;
  category: string;
  detail: string;
  severity: 'low' | 'medium' | 'high';
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  note: string | null;
}

/**
 * A student reports a trip.
 *
 * Written with the Admin SDK on purpose: the reporter must not be able to edit
 * or delete the record afterwards, and no other student may read it. Only the
 * admin surface lists them.
 */
export async function fileIncident(input: {
  reporter: { uid: string; email: string | null };
  rideId?: string | null;
  againstUid?: string | null;
  category: string;
  detail: string;
  severity?: 'low' | 'medium' | 'high';
}): Promise<{ id: string }> {
  const db = getAdminFirestore();
  if (!db) throw new Error('Admin access is not configured.');
  const now = new Date().toISOString();

  const ref = await db.collection('incidents').add({
    rideId: input.rideId ?? null,
    reporterUid: input.reporter.uid,
    reporterEmail: input.reporter.email,
    againstUid: input.againstUid ?? null,
    category: input.category.slice(0, 40),
    detail: input.detail.slice(0, 1000),
    severity: input.severity ?? 'medium',
    status: 'OPEN',
    createdAt: now,
    resolvedAt: null,
    resolvedBy: null,
    note: null,
  });

  return { id: ref.id };
}

export async function listIncidents(limit = 50): Promise<IncidentRow[]> {
  const db = getAdminFirestore();
  if (!db) throw new Error('Admin access is not configured.');
  const snapshot = await db
    .collection('incidents')
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();

  return snapshot.docs.map((entry) => {
    const data = entry.data();
    return {
      id: entry.id,
      rideId: data.rideId ?? null,
      reporterUid: String(data.reporterUid ?? ''),
      reporterEmail: data.reporterEmail ?? null,
      againstUid: data.againstUid ?? null,
      category: String(data.category ?? 'other'),
      detail: String(data.detail ?? ''),
      severity: (data.severity as IncidentRow['severity']) ?? 'medium',
      status: (data.status as IncidentRow['status']) ?? 'OPEN',
      createdAt: String(data.createdAt ?? ''),
      resolvedAt: data.resolvedAt ?? null,
      resolvedBy: data.resolvedBy ?? null,
      note: data.note ?? null,
    };
  });
}

export async function resolveIncident(
  actor: AdminIdentity,
  incidentId: string,
  note: string,
): Promise<void> {
  const db = getAdminFirestore();
  if (!db) throw new Error('Admin access is not configured.');
  await db.collection('incidents').doc(incidentId).update({
    status: 'RESOLVED',
    resolvedAt: new Date().toISOString(),
    resolvedBy: actor.email,
    note: note.slice(0, 500),
  });
  await audit({ actor: actor.email, action: 'incident.resolve', target: incidentId });
}
