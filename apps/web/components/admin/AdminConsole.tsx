'use client';

import { useCallback, useEffect, useState } from 'react';
import { CAMPUSES, HUBS } from '@bits/shared';
import { RefractiveGlassCard } from '@/components/glass/RefractiveGlassCard';

/**
 * Admin console: the destructive controls.
 *
 * Every button here hits a route that re-checks the admin session server-side —
 * this component holds no authority of its own. It is a UI over `/api/admin/*`.
 */

interface AdminUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  disabled: boolean;
  lastSignIn: string | null;
  campus: string | null;
  hostel: string | null;
}

interface AuditRow {
  actor: string;
  action: string;
  target?: string;
  detail?: string;
  at: string;
}

type Tab = 'users' | 'rides' | 'message';

const input =
  'w-full rounded-xl border border-rim bg-black/30 px-3 py-2 text-[11.5px] text-cloud placeholder:text-cloud/40 focus:border-sunshine/50 focus:outline-none';
const label = 'mb-1 block text-[9.5px] uppercase tracking-wider text-cloud/55';

async function call(path: string, init?: RequestInit) {
  const response = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) throw new Error(String(data.message ?? data.error ?? `HTTP ${response.status}`));
  return data;
}

export function AdminConsole({ canWrite }: { canWrite: boolean }) {
  const [tab, setTab] = useState<Tab>('users');
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const filteredUsers = (users ?? []).filter((user) => {
    const needle = userSearch.trim().toLowerCase();
    if (!needle) return true;
    return `${user.displayName ?? ''} ${user.email ?? ''} ${user.uid}`.toLowerCase().includes(needle);
  });
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const flash = (tone: 'ok' | 'err', text: string) => {
    setNotice({ tone, text });
    window.setTimeout(() => setNotice(null), 5000);
  };

  const load = useCallback(async () => {
    if (!canWrite) return;
    try {
      const [userData, auditData] = await Promise.all([
        call('/api/admin/users'),
        call('/api/admin/announce'),
      ]);
      setUsers((userData.users as AdminUser[]) ?? []);
      setAudit((auditData.entries as AuditRow[]) ?? []);
    } catch (error) {
      setUsers([]);
      flash('err', error instanceof Error ? error.message : 'Could not load the roster.');
    }
  }, [canWrite]);

  useEffect(() => {
    void load();
  }, [load]);

  /* ---------------- add user ---------------- */
  const [newUser, setNewUser] = useState<{
    email: string;
    displayName: string;
    campus: string;
    hostel: string;
  }>({
    email: '',
    displayName: '',
    campus: CAMPUSES[0]?.id ?? 'pilani',
    hostel: '',
  });

  const addUser = async () => {
    setBusy(true);
    try {
      await call('/api/admin/users', { method: 'POST', body: JSON.stringify(newUser) });
      flash('ok', `Pre-provisioned ${newUser.email}. It attaches on their first sign-in.`);
      setNewUser({ email: '', displayName: '', campus: CAMPUSES[0]?.id ?? 'pilani', hostel: '' });
      await load();
    } catch (error) {
      flash('err', error instanceof Error ? error.message : 'Could not add that user.');
    } finally {
      setBusy(false);
    }
  };

  const removeUser = async (user: AdminUser) => {
    if (!window.confirm(`Remove ${user.email ?? user.uid}? Their account, hosted rides and seats are deleted. This cannot be undone.`)) return;
    setBusy(true);
    try {
      await call(`/api/admin/users?uid=${encodeURIComponent(user.uid)}`, { method: 'DELETE' });
      flash('ok', `Removed ${user.email ?? user.uid}.`);
      await load();
    } catch (error) {
      flash('err', error instanceof Error ? error.message : 'Could not remove that user.');
    } finally {
      setBusy(false);
    }
  };

  const toggleDisabled = async (user: AdminUser) => {
    setBusy(true);
    try {
      await call(`/api/admin/users?uid=${encodeURIComponent(user.uid)}`, {
        method: 'PATCH',
        body: JSON.stringify({ disabled: !user.disabled }),
      });
      flash('ok', `${user.disabled ? 'Restored' : 'Suspended'} ${user.email ?? user.uid}.`);
      await load();
    } catch (error) {
      flash('err', error instanceof Error ? error.message : 'Could not update that user.');
    } finally {
      setBusy(false);
    }
  };

  /* ---------------- ride on behalf ---------------- */
  const [ride, setRide] = useState({
    hostUid: '',
    origin: 'Pilani Campus',
    destination: 'Delhi Airport T3',
    date: '',
    time: '09:00',
    flex: 90,
    seats: 4,
    fare: 4000,
    luggage: 3,
    vehicle: 'SU_CAB',
    notes: '',
  });

  const createRide = async () => {
    setBusy(true);
    try {
      const departAt = new Date(`${ride.date}T${ride.time}:00+05:30`).toISOString();
      await call('/api/admin/rides', {
        method: 'POST',
        body: JSON.stringify({
          ...ride,
          departAt,
          flexWindowMinutes: ride.flex,
          luggageCapacity: ride.luggage,
        }),
      });
      flash('ok', 'Ride created and attributed to that host.');
      await load();
    } catch (error) {
      flash('err', error instanceof Error ? error.message : 'Could not create that ride.');
    } finally {
      setBusy(false);
    }
  };

  /* ---------------- message ---------------- */
  const [message, setMessage] = useState({ audience: 'all' as 'all' | 'user', uid: '', title: '', body: '' });

  const sendMessage = async () => {
    setBusy(true);
    try {
      await call('/api/admin/announce', { method: 'POST', body: JSON.stringify(message) });
      flash('ok', message.audience === 'all' ? 'Sent to everyone.' : 'Sent to that student.');
      setMessage({ ...message, title: '', body: '' });
      await load();
    } catch (error) {
      flash('err', error instanceof Error ? error.message : 'Could not send that message.');
    } finally {
      setBusy(false);
    }
  };

  if (!canWrite) {
    return (
      <RefractiveGlassCard radius={22} className="p-5">
        <p className="text-[12.5px] font-semibold text-cloud">Admin console locked</p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-cloud/70">
          Destructive tools are not switched on for this deployment yet. Everything above stays
          read-only until the project owner enables them.
        </p>
      </RefractiveGlassCard>
    );
  }

  return (
    <RefractiveGlassCard radius={22} className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[13px] font-semibold text-cloud">Admin console</h2>
        <div className="flex gap-1 rounded-full border border-rim p-1">
          {(['users', 'rides', 'message'] as Tab[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`rounded-full px-3 py-1 text-[10.5px] font-medium capitalize ${
                tab === item ? 'bg-sunshine text-graphite' : 'text-cloud/70 hover:text-cloud'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {notice ? (
        <p className={`mt-3 text-[11px] ${notice.tone === 'ok' ? 'text-success/90' : 'text-danger/90'}`}>
          {notice.text}
        </p>
      ) : null}

      {/* ---------------- users ---------------- */}
      {tab === 'users' ? (
        <div className="mt-4">
          <input
            value={userSearch}
            onChange={(event) => setUserSearch(event.target.value)}
            placeholder="Search name or email…"
            className={`${input} mb-2 max-w-[280px]`}
          />
          <div className="max-h-[320px] overflow-y-auto pr-1">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="text-[9px] uppercase tracking-[0.14em] text-cloud/50">
                  <th className="pb-2 font-medium">Student</th>
                  <th className="pb-2 font-medium">Campus</th>
                  <th className="pb-2 font-medium">Last seen</th>
                  <th className="pb-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users === null ? (
                  <tr>
                    <td colSpan={4} className="py-5 text-center text-[11px] text-cloud/55">
                      Loading roster…
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-5 text-center text-[11px] text-cloud/55">
                      No accounts yet.
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-5 text-center text-[11px] text-cloud/55">
                      Nobody matches that search.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.uid} className="border-t border-white/[0.07] text-[11px]">
                      <td className="py-2 pr-3">
                        <span className="block text-cloud/90">{user.displayName ?? '—'}</span>
                        <span className="block text-[10px] text-cloud/55">{user.email ?? user.uid}</span>
                      </td>
                      <td className="py-2 pr-3 text-cloud/70">{user.campus ?? '—'}</td>
                      <td className="py-2 pr-3 text-cloud/70">
                        {user.lastSignIn ? user.lastSignIn.slice(0, 10) : 'never'}
                      </td>
                      <td className="py-2 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleDisabled(user)}
                            className="rounded-md border border-rim px-2 py-1 text-[10px] text-cloud/75 disabled:opacity-50"
                          >
                            {user.disabled ? 'Restore' : 'Suspend'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void removeUser(user)}
                            className="rounded-md border border-danger/40 px-2 py-1 text-[10px] text-danger/90 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 border-t border-white/[0.07] pt-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-cloud/55">Add a student</p>
            <p className="mt-1 text-[10px] leading-relaxed text-cloud/50">
              Only Google can create the account. This pre-provisions the profile by email; it
              attaches automatically the first time they sign in with a campus account.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label>
                <span className={label}>Email</span>
                <input
                  className={input}
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="name@pilani.bits-pilani.ac.in"
                />
              </label>
              <label>
                <span className={label}>Name</span>
                <input
                  className={input}
                  value={newUser.displayName}
                  onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })}
                  placeholder="Aarnav Saparia"
                />
              </label>
              <label>
                <span className={label}>Campus</span>
                <select
                  className={input}
                  value={newUser.campus}
                  onChange={(e) => setNewUser({ ...newUser, campus: e.target.value })}
                >
                  {CAMPUSES.map((campus) => (
                    <option key={campus.id} value={campus.id} className="bg-ink">
                      {campus.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className={label}>Hostel (optional)</span>
                <input
                  className={input}
                  value={newUser.hostel}
                  onChange={(e) => setNewUser({ ...newUser, hostel: e.target.value })}
                  placeholder="Bhagirath"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => void addUser()}
              disabled={busy || !newUser.email || !newUser.displayName}
              className="mt-2 rounded-lg bg-sunshine px-3 py-1.5 text-[11px] font-semibold text-graphite disabled:opacity-50"
            >
              Add student
            </button>
          </div>
        </div>
      ) : null}

      {/* ---------------- ride on behalf ---------------- */}
      {tab === 'rides' ? (
        <div className="mt-4">
          <p className="text-[10px] leading-relaxed text-cloud/55">
            Post a ride attributed to any student. It appears in Explore exactly like one they posted
            themselves, and the audit log records that you created it.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className={label}>Host</span>
              <select
                className={input}
                value={ride.hostUid}
                onChange={(e) => setRide({ ...ride, hostUid: e.target.value })}
              >
                <option value="" className="bg-ink">
                  Choose a student…
                </option>
                {(users ?? []).map((user) => (
                  <option key={user.uid} value={user.uid} className="bg-ink">
                    {user.displayName ?? user.email} ({user.email})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={label}>From</span>
              <select className={input} value={ride.origin} onChange={(e) => setRide({ ...ride, origin: e.target.value })}>
                {HUBS.map((hub) => (
                  <option key={hub.id} value={hub.label} className="bg-ink">
                    {hub.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={label}>To</span>
              <select className={input} value={ride.destination} onChange={(e) => setRide({ ...ride, destination: e.target.value })}>
                {HUBS.map((hub) => (
                  <option key={hub.id} value={hub.label} className="bg-ink">
                    {hub.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={label}>Date</span>
              <input type="date" className={input} value={ride.date} onChange={(e) => setRide({ ...ride, date: e.target.value })} />
            </label>
            <label>
              <span className={label}>Leaves (IST)</span>
              <input type="time" className={input} value={ride.time} onChange={(e) => setRide({ ...ride, time: e.target.value })} />
            </label>
            <label>
              <span className={label}>Seats</span>
              <input type="number" min={1} max={6} className={input} value={ride.seats} onChange={(e) => setRide({ ...ride, seats: Number(e.target.value) })} />
            </label>
            <label>
              <span className={label}>Total fare (₹)</span>
              <input type="number" min={0} step={50} className={input} value={ride.fare} onChange={(e) => setRide({ ...ride, fare: Number(e.target.value) })} />
            </label>
            <label>
              <span className={label}>Flexible by (minutes)</span>
              <input type="number" min={0} max={240} className={input} value={ride.flex} onChange={(e) => setRide({ ...ride, flex: Number(e.target.value) })} />
            </label>
            <label>
              <span className={label}>Boot fits (trolley bags)</span>
              <input type="number" min={0} max={8} className={input} value={ride.luggage} onChange={(e) => setRide({ ...ride, luggage: Number(e.target.value) })} />
            </label>
            <label>
              <span className={label}>Vehicle</span>
              <select className={input} value={ride.vehicle} onChange={(e) => setRide({ ...ride, vehicle: e.target.value })}>
                <option value="SU_CAB" className="bg-ink">SU cab</option>
                <option value="PRIVATE_CAB" className="bg-ink">Private cab</option>
                <option value="AUTO" className="bg-ink">Auto</option>
                <option value="TRAIN_BUS_COMPANION" className="bg-ink">Train / bus companion</option>
              </select>
            </label>
            <label className="sm:col-span-2">
              <span className={label}>Note (optional)</span>
              <input className={input} maxLength={280} value={ride.notes} onChange={(e) => setRide({ ...ride, notes: e.target.value })} placeholder="Main gate, boot is big…" />
            </label>
          </div>
          <button
            type="button"
            onClick={() => void createRide()}
            disabled={busy || !ride.hostUid || !ride.date}
            className="mt-2 rounded-lg bg-sunshine px-3 py-1.5 text-[11px] font-semibold text-graphite disabled:opacity-50"
          >
            Create ride for this host
          </button>
        </div>
      ) : null}

      {/* ---------------- message ---------------- */}
      {tab === 'message' ? (
        <div className="mt-4">
          <p className="text-[10px] leading-relaxed text-cloud/55">
            Delivered in-app when the student next opens the app. No email or SMS provider is wired
            up — this does not pretend to send mail.
          </p>
          <div className="mt-3 flex gap-1 rounded-full border border-rim p-1">
            {(['all', 'user'] as const).map((audience) => (
              <button
                key={audience}
                type="button"
                onClick={() => setMessage({ ...message, audience })}
                className={`rounded-full px-3 py-1 text-[10.5px] font-medium ${
                  message.audience === audience ? 'bg-sunshine text-graphite' : 'text-cloud/70'
                }`}
              >
                {audience === 'all' ? 'Everyone' : 'One student'}
              </button>
            ))}
          </div>

          {message.audience === 'user' ? (
            <label className="mt-3 block">
              <span className={label}>Student</span>
              <select className={input} value={message.uid} onChange={(e) => setMessage({ ...message, uid: e.target.value })}>
                <option value="" className="bg-ink">
                  Choose a student…
                </option>
                {(users ?? []).map((user) => (
                  <option key={user.uid} value={user.uid} className="bg-ink">
                    {user.displayName ?? user.email}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="mt-3 block">
            <span className={label}>Title</span>
            <input className={input} maxLength={80} value={message.title} onChange={(e) => setMessage({ ...message, title: e.target.value })} placeholder="Cabs to Delhi on Friday" />
          </label>
          <label className="mt-2 block">
            <span className={label}>Message</span>
            <textarea
              className={`${input} min-h-[84px] resize-none`}
              maxLength={400}
              value={message.body}
              onChange={(e) => setMessage({ ...message, body: e.target.value })}
              placeholder="Four of us are leaving at 6pm from the main gate — two seats free."
            />
          </label>
          <button
            type="button"
            onClick={() => void sendMessage()}
            disabled={busy || !message.title.trim() || !message.body.trim()}
            className="mt-2 rounded-lg bg-sunshine px-3 py-1.5 text-[11px] font-semibold text-graphite disabled:opacity-50"
          >
            Send message
          </button>
        </div>
      ) : null}

      {/* ---------------- audit ---------------- */}
      <div className="mt-5 border-t border-white/[0.07] pt-4">
        <p className="text-[10px] uppercase tracking-[0.16em] text-cloud/55">Audit log</p>
        {audit.length === 0 ? (
          <p className="mt-2 text-[10.5px] text-cloud/50">No admin actions recorded yet.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {audit.slice(0, 12).map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="flex flex-wrap items-baseline gap-2 text-[10.5px]">
                <span className="font-mono text-[9.5px] text-cloud/45">{entry.at.slice(11, 16)}</span>
                <span className="text-cloud/80">{entry.action}</span>
                {entry.target ? <span className="truncate text-cloud/55">{entry.target}</span> : null}
                <span className="ml-auto text-cloud/45">{entry.actor}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </RefractiveGlassCard>
  );
}
