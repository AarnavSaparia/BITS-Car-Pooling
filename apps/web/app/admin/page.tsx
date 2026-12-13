'use client';

import { Logo } from '@/components/brand/Logo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';
import { AuthGate } from '@/components/auth/AuthGate';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { RefractiveGlassCard } from '@/components/glass/RefractiveGlassCard';
import { BUILD_STAMP } from '@/lib/build';
import { formatIST, formatRupees, splitFare } from '@bits/shared';
import { isFirebaseConfigured, subscribeOpenRides, type RideDoc } from '@/lib/firebase/rides';
import { AdminConsole } from '@/components/admin/AdminConsole';
import { Menu } from '@/components/ui/Menu';

/**
 * Admin dashboard.
 *
 * Everything numeric here is either real (rate-limit budget from /api/health,
 * auth mode from the session route, storage bucket from the Firebase config) or
 * clearly labelled demo (rides come from the seed, the audit log is a fixture).
 * Step 4 swaps the demo sources for Firestore queries — the layout does not move.
 */

const SECURITY_POSTURE = [
  {
    label: 'Session',
    value: 'HttpOnly cookie, 5-day expiry',
    note: 'Set only after the Admin SDK verifies the ID token.',
    ok: true,
  },
  {
    label: 'CSP',
    value: "script-src 'self' + inline",
    note: 'No eval in production. Prerendered pages cannot carry a nonce.',
    ok: true,
  },
  {
    label: 'Rate limits',
    value: '60/min API · 10/min sign-in',
    note: 'In-memory, per IP. Swap for Redis before scale.',
    ok: true,
  },
];


function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <RefractiveGlassCard radius={20} className="p-4">
      <p className="text-[10px] uppercase tracking-[0.16em] text-cloud/58">{label}</p>
      <p className="mt-2 text-[26px] font-semibold leading-none tracking-tight text-cloud">{value}</p>
      <p className="mt-2 text-[10.5px] leading-relaxed text-cloud/58">{hint}</p>
    </RefractiveGlassCard>
  );
}

function AdminDashboard() {
  const { user, mode, role, signOut } = useAuth();
  const [rides, setRides] = useState<RideDoc[]>([]);
  const [health, setHealth] = useState<{
    auth?: { sessionVerification?: string };
    rateLimit?: { limit?: number; remaining?: number };
  } | null>(null);

  // Live rate-limit budget. Fetched on mount and on demand, so the panel is real.
  const refreshHealth = useCallback(() => {
    fetch('/api/health', { cache: 'no-store' })
      .then((response) => response.json())
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  // Live rides, straight from Firestore. Empty means empty — no fixture rows.
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeOpenRides(setRides);
  }, []);

  const openRides = rides;

  const [rideSearch, setRideSearch] = useState('');
  const [rideSort, setRideSort] = useState<'depart' | 'seats' | 'new'>('depart');
  const [ridePage, setRidePage] = useState(1);
  const [deletingRide, setDeletingRide] = useState<string | null>(null);
  const [rideNotice, setRideNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [incidents, setIncidents] = useState<
    | Array<{
        id: string;
        category: string;
        detail: string;
        severity: string;
        status: string;
        reporterEmail: string | null;
        reporterUid: string;
        rideId: string | null;
        createdAt: string;
      }>
    | null
  >(null);

  const loadIncidents = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/incidents');
      if (!response.ok) {
        setIncidents([]);
        return;
      }
      const data = (await response.json()) as { incidents?: typeof incidents };
      setIncidents(data.incidents ?? []);
    } catch {
      setIncidents([]);
    }
  }, []);

  const resolveReport = async (id: string) => {
    try {
      await fetch('/api/admin/incidents', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, note: 'Resolved from the dashboard.' }),
      });
      void loadIncidents();
    } catch {
      /* the list refreshes on the next load anyway */
    }
  };

  useEffect(() => {
    void loadIncidents();
  }, [loadIncidents]);

  const filteredRides = useMemo(() => {
    const needle = rideSearch.trim().toLowerCase();
    const list = openRides.filter((ride) =>
      needle
        ? `${ride.origin} ${ride.destination} ${ride.hostName}`.toLowerCase().includes(needle)
        : true,
    );
    return list.sort((a, b) => {
      if (rideSort === 'seats') {
        return b.totalSeats - b.seatsTaken - (a.totalSeats - a.seatsTaken);
      }
      if (rideSort === 'new') return b.createdAt.localeCompare(a.createdAt);
      return a.departAt.localeCompare(b.departAt);
    });
  }, [openRides, rideSearch, rideSort]);

  const visibleRides = filteredRides.slice(0, ridePage * 12);

  const deleteRide = async (ride: RideDoc) => {
    if (!window.confirm(`Delete the ride ${ride.origin} → ${ride.destination}? This cannot be undone.`)) {
      return;
    }
    setDeletingRide(ride.id);
    setRideNotice(null);
    try {
      const response = await fetch(`/api/admin/rides?id=${encodeURIComponent(ride.id)}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? 'Could not delete that ride.');
      }
      setRideNotice({ tone: 'ok', text: 'Ride deleted.' });
    } catch (cause) {
      setRideNotice({
        tone: 'err',
        text: cause instanceof Error ? cause.message : 'Could not delete that ride.',
      });
    } finally {
      setDeletingRide(null);
    }
  };
  const seatsOpen = openRides.reduce((total, ride) => total + (ride.totalSeats - ride.seatsTaken), 0);

  return (
    <main className="relative">
      <AmbientBackdrop />

      <div className="relative z-10 mx-auto w-full max-w-[1120px] px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/app" aria-label="Back to the app">
              <Logo size={34} />
            </Link>
            <div className="leading-tight">
              <p className="text-[14px] font-semibold tracking-tight text-cloud">Admin</p>
              <p className="text-[10.5px] text-cloud/62">
                {user?.email ?? (mode === 'demo' ? 'demo session' : 'signed out')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                mode === 'admin'
                  ? 'border-success/35 bg-success/10 text-success'
                  : 'border-warning/35 bg-warning/10 text-warning'
              }`}
            >
              {mode === 'admin' ? `verified · ${role}` : 'demo mode'}
            </span>
            <button
              type="button"
              onClick={() => signOut()}
              className="rounded-full border border-rim bg-white/[0.04] px-3 py-1.5 text-[11px] text-cloud/80 transition-colors hover:text-cloud"
            >
              Sign out
            </button>
          </div>
        </header>

        {mode !== 'admin' ? (
          <div className="mt-5 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3">
            <p className="text-[11px] font-semibold text-warning/90">Demo mode</p>
            <p className="mt-1 text-[11px] leading-relaxed text-cloud/74">
              No server session is being verified. Add the <code>FIREBASE_ADMIN_*</code> values and
              set <code>NEXT_PUBLIC_DEV_AUTH_BYPASS=false</code> to lock this page to the accounts in{' '}
              <code>ADMIN_EMAILS</code>.
            </p>
          </div>
        ) : null}

        <h1 className="mt-9 text-[clamp(1.8rem,3.4vw,2.6rem)] font-bold tracking-[-0.03em] text-cloud">
          Operations
        </h1>
        <p className="mt-2 text-[12.5px] text-cloud/66">
          Every number here is read live: rides from Firestore, the rate budget from{' '}
          <code className="text-cloud/80">/api/health</code>, the session mode from the cookie.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Open rides" value={String(openRides.length)} hint="live, status = OPEN" />
          <Stat label="Seats open" value={String(seatsOpen)} hint="across the open rides" />
          <Stat
            label="Rate budget left"
            value={health?.rateLimit?.remaining !== undefined ? String(health.rateLimit.remaining) : '—'}
            hint="live, this IP, per minute"
          />
          <Stat
            label="Session check"
            value={health?.auth?.sessionVerification === 'firebase-admin' ? 'Admin SDK' : 'Demo'}
            hint="live, from /api/health"
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          {/* Rides table */}
          <RefractiveGlassCard radius={22} className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-cloud">Rides</h2>
              <span className="text-[10px] uppercase tracking-wider text-cloud/56">live</span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                value={rideSearch}
                onChange={(event) => setRideSearch(event.target.value)}
                placeholder="Search route or host…"
                className="w-full rounded-full border border-rim bg-black/30 px-3.5 py-1.5 text-[11px] text-cloud placeholder:text-cloud/50 focus:border-sunshine/50 focus:outline-none sm:max-w-[220px]"
              />
              <Menu
                value={rideSort}
                onChange={setRideSort}
                options={[
                  { value: 'depart', label: 'Soonest first' },
                  { value: 'seats', label: 'Most seats' },
                  { value: 'new', label: 'Newest first' },
                ]}
              />
              <span className="text-[10px] text-cloud/50 sm:ml-auto">
                {visibleRides.length} of {openRides.length}
              </span>
            </div>

            {/* Bounded: the page does not grow with the table. */}
            <div className="mt-3 max-h-[340px] overflow-y-auto pr-1">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-[#0B1020]/90">
                  <tr className="text-[9.5px] uppercase tracking-[0.14em] text-cloud/56">
                    <th className="pb-2 font-medium">Route</th>
                    <th className="pb-2 font-medium">Host</th>
                    <th className="pb-2 font-medium">Departs</th>
                    <th className="pb-2 font-medium">Seats</th>
                    <th className="pb-2 text-right font-medium">Per head</th>
                    <th className="pb-2 text-right font-medium"> </th>
                  </tr>
                </thead>
                <tbody>
                  {openRides.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[11.5px] text-cloud/58">
                        {isFirebaseConfigured
                          ? 'No open rides right now.'
                          : 'Firebase is not connected — no data source.'}
                      </td>
                    </tr>
                  ) : null}

                  {visibleRides.length === 0 && openRides.length > 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[11.5px] text-cloud/58">
                        Nothing matches that search.
                      </td>
                    </tr>
                  ) : null}

                  {visibleRides.map((ride) => (
                    <tr key={ride.id} className="border-t border-white/[0.06] text-[11.5px]">
                      <td className="py-2.5 pr-3 text-cloud/80">
                        {ride.origin} → {ride.destination}
                      </td>
                      <td className="py-2.5 pr-3 text-cloud/70">{ride.hostName}</td>
                      <td className="py-2.5 pr-3 text-cloud/70">{formatIST(ride.departAt)}</td>
                      <td className="py-2.5 pr-3 text-cloud/70">
                        {ride.totalSeats - ride.seatsTaken}/{ride.totalSeats}
                      </td>
                      <td className="py-2.5 text-right text-cloud/80">
                        {formatRupees(splitFare(ride.totalFare, ride.totalSeats, 1).perPerson)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={deletingRide === ride.id}
                          onClick={() => void deleteRide(ride)}
                          className="rounded-md border border-danger/40 px-2 py-1 text-[10px] text-danger/90 disabled:opacity-50"
                        >
                          {deletingRide === ride.id ? 'Removing…' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {visibleRides.length < filteredRides.length ? (
                <button
                  type="button"
                  onClick={() => setRidePage((page) => page + 1)}
                  className="mt-3 w-full rounded-lg border border-rim py-1.5 text-[10.5px] text-cloud/70 hover:text-cloud"
                >
                  Show more ({filteredRides.length - visibleRides.length} left)
                </button>
              ) : null}
            </div>

            {rideNotice ? (
              <p
                className={`mt-2 text-[10.5px] ${
                  rideNotice.tone === 'ok' ? 'text-success/90' : 'text-danger/90'
                }`}
              >
                {rideNotice.text}
              </p>
            ) : null}
          </RefractiveGlassCard>

          {/* Incidents */}
          <RefractiveGlassCard radius={22} className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-cloud">Reports</h2>
              <button
                type="button"
                onClick={() => void loadIncidents()}
                className="text-[10px] text-cloud/55 underline decoration-cloud/25 underline-offset-2 hover:text-cloud"
              >
                Refresh
              </button>
            </div>

            {incidents === null ? (
              <p className="mt-3 text-[11px] text-cloud/55">Loading…</p>
            ) : incidents.length === 0 ? (
              <p className="mt-3 text-[11px] leading-relaxed text-cloud/60">
                No reports. Students can file one from My Rides — no-show, unsafe driving,
                harassment, fare dispute.
              </p>
            ) : (
              <div className="mt-3 max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {incidents.map((incident) => (
                  <div
                    key={incident.id}
                    className="rounded-xl border border-rim bg-black/25 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-[2px] text-[9.5px] font-bold uppercase ${
                          incident.severity === 'high'
                            ? 'bg-danger/20 text-danger'
                            : 'bg-warning/15 text-warning'
                        }`}
                      >
                        {incident.category}
                      </span>
                      <span className="text-[9.5px] text-cloud/45">
                        {incident.status === 'OPEN' ? 'open' : 'resolved'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-cloud/80">{incident.detail}</p>
                    <p className="mt-1 text-[9.5px] text-cloud/45">
                      {incident.reporterEmail ?? incident.reporterUid}
                      {incident.rideId ? ` · ride ${incident.rideId.slice(0, 6)}` : ''}
                    </p>
                    {incident.status === 'OPEN' ? (
                      <button
                        type="button"
                        onClick={() => void resolveReport(incident.id)}
                        className="mt-1.5 rounded-md border border-rim px-2 py-0.5 text-[9.5px] text-cloud/70 hover:text-cloud"
                      >
                        Mark resolved
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </RefractiveGlassCard>

          {/* Security posture */}
          <RefractiveGlassCard radius={22} className="p-5">
            <h2 className="text-[13px] font-semibold text-cloud">Security posture</h2>
            <ul className="mt-3 space-y-3">
              {SECURITY_POSTURE.map((item) => (
                <li key={item.label} className="flex items-start gap-2.5">
                  <span
                    className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${
                      item.ok ? 'bg-success' : 'bg-warning'
                    }`}
                  />
                  <div>
                    <p className="text-[11.5px] font-medium text-cloud/85">
                      {item.label}
                      <span className="ml-2 font-normal text-cloud/66">{item.value}</span>
                    </p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-cloud/56">{item.note}</p>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={refreshHealth}
              className="mt-4 w-full rounded-xl border border-rim bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-cloud/82 transition-colors hover:border-sunshine/40 hover:text-cloud"
            >
              Refresh live numbers
            </button>
          </RefractiveGlassCard>
        </div>

        <div className="mt-4">
          <AdminConsole canWrite={mode === 'admin'} />
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4">
          <p className="text-[10.5px] text-cloud/56">{BUILD_STAMP}</p>
          <p className="text-[10.5px] text-cloud/52">Admin · restricted route</p>
        </footer>
      </div>
    </main>
  );
}

export default function AdminPage() {
  return (
    <AuthGate requireAdmin>
      <AdminDashboard />
    </AuthGate>
  );
}
