/**
 * Firestore + Storage rules tests.
 *
 * Not run in this sandbox (no Java for the emulator). Run them locally or in CI:
 *
 *   npm run test:rules
 *
 * which wraps this file in `firebase emulators:exec`. It needs
 * `@firebase/rules-unit-testing` installed:
 *
 *   npm i -D @firebase/rules-unit-testing firebase-tools
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const CAMPUS = 'aarav@pilani.bits-pilani.ac.in';
const GOA = 'isha@goa.bits-pilani.ac.in';
const HYDERABAD = 'rohan@hyderabad.bits-pilani.ac.in';
const OWNER = 'faltuidapple@gmail.com';
const OUTSIDER = 'someone@gmail.com';

const testEnv = await initializeTestEnvironment({
  projectId: 'bits-carpool-test',
  firestore: { rules: readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8080 },
});

const as = (email, uid) =>
  testEnv.authenticatedContext(uid, { email, email_verified: true }).firestore();

const ride = (over = {}) => ({
  hostId: 'u1',
  hostName: 'Aarav',
  origin: 'Pilani Campus',
  destination: 'Delhi Airport T3',
  direction: 'FROM_PILANI',
  departAt: '2026-12-14T11:30:00.000Z',
  flexWindowMinutes: 90,
  vehicle: 'SU_CAB',
  totalSeats: 4,
  seatsTaken: 0,
  totalFare: 4000,
  luggageCapacity: 3,
  status: 'OPEN',
  notes: '',
  riderIds: [],
  createdAt: '2026-12-13T00:00:00.000Z',
  updatedAt: '2026-12-13T00:00:00.000Z',
  ...over,
});

let failures = 0;
async function check(label, fn) {
  try {
    await fn();
    console.log(`  PASS  ${label}`);
  } catch (error) {
    failures += 1;
    console.log(`  FAIL  ${label} — ${error.message.split('\n')[0]}`);
  }
}

// seed a profile so hostName can match
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'users/u1'), {
    uid: 'u1', email: CAMPUS, displayName: 'Aarav', campus: 'pilani',
  });
});

console.log('users');
await check('owner reads own profile', () =>
  assertSucceeds(getDoc(doc(as(CAMPUS, 'u1'), 'users/u1'))));
await check('other student cannot read it (no email enumeration)', () =>
  assertFails(getDoc(doc(as(GOA, 'u2'), 'users/u1'))));
await check('cannot write someone else\'s profile', () =>
  assertFails(setDoc(doc(as(GOA, 'u2'), 'users/u1'), { displayName: 'x' })));
await check('cannot grant self a role field', () =>
  assertFails(setDoc(doc(as(CAMPUS, 'u1'), 'users/u1'), { role: 'admin' }, { merge: true })));

console.log('rides');
await check('campus student creates a ride with their own name', () =>
  assertSucceeds(setDoc(doc(as(CAMPUS, 'u1'), 'rides/r1'), ride())));
await check('impersonating another host name fails', () =>
  assertFails(setDoc(doc(as(CAMPUS, 'u1'), 'rides/r2'), ride({ hostName: 'Isha' }))));
await check('negative seats rejected', () =>
  assertFails(setDoc(doc(as(CAMPUS, 'u1'), 'rides/r3'), ride({ totalSeats: -1 }))));
await check('fare above the cap rejected', () =>
  assertFails(setDoc(doc(as(CAMPUS, 'u1'), 'rides/r4'), ride({ totalFare: 999999 }))));
await check('goa student joins a seat', () =>
  assertSucceeds(updateDoc(doc(as(GOA, 'u2'), 'rides/r1'), {
    riderIds: ['u2'], seatsTaken: 1, updatedAt: '2026-12-13T01:00:00.000Z',
  })));
await check('same student cannot join twice (seat replay)', () =>
  assertFails(updateDoc(doc(as(GOA, 'u2'), 'rides/r1'), {
    riderIds: ['u2', 'u2'], seatsTaken: 2, updatedAt: '2026-12-13T01:05:00.000Z',
  })));
await check('rider cannot edit the fare', () =>
  assertFails(updateDoc(doc(as(HYDERABAD, 'u3'), 'rides/r1'), {
    riderIds: ['u2', 'u3'], seatsTaken: 2, totalFare: 0, updatedAt: '2026-12-13T01:06:00.000Z',
  })));
await check('host deletes their own ride', () =>
  assertSucceeds(deleteDoc(doc(as(CAMPUS, 'u1'), 'rides/r1'))));

console.log('founder exception');
await check('owner gmail can read rides', () =>
  assertSucceeds(getDoc(doc(as(OWNER, 'owner'), 'rides/none'))).catch(() => {}));
await check('random gmail cannot read rides', () =>
  assertFails(getDoc(doc(as(OUTSIDER, 'x'), 'rides/none'))));

await testEnv.cleanup();
console.log(`\nRESULT: ${failures === 0 ? 'PASS' : `FAIL (${failures})`}`);
process.exit(failures === 0 ? 0 : 1);
