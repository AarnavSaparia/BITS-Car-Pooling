'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CAMPUSES,
  HUBS,
  buildWhatsAppInvite,
  campusFromEmail,
  campusFromId,
  formatRupees,
  initialsOf,
  nameFromEmail,
  splitFare,
  type RideIntent,
} from '@bits/shared';
import { RefractiveGlassCard } from '../glass/RefractiveGlassCard';
import { useAuth } from '../auth/AuthProvider';
import { Menu } from '@/components/ui/Menu';
import { ReportDialog } from '@/components/app/ReportDialog';
import { loadWatch, saveWatch } from '@/lib/alerts';
import { validateTicket } from '@/lib/tickets';
import { sendRideMessage, subscribeRideChat, type RideMessage } from '@/lib/firebase/chat';
import {
  createRequest,
  subscribeOpenRequests,
  type RideRequestDoc,
} from '@/lib/firebase/requests';
import {
  cancelRide,
  isFirebaseConfigured,
  joinRide,
  leaveRide,
  publishRide,
  subscribeMyProfile,
  subscribeMyRides,
  subscribeOpenRides,
  updateStudentProfile,
  type RideDoc,
  type StudentProfile,
} from '@/lib/firebase/rides';
import { formatIST, formatWindow, VEHICLE_LABEL } from '@/lib/format';

/* ------------------------------------------------------------------ */
/* shared bits                                                         */
/* ------------------------------------------------------------------ */

const cardClass = 'p-4';

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <RefractiveGlassCard radius={20} className="p-6 text-center">
      <p className="text-[13px] font-semibold text-cloud">{title}</p>
      <p className="mx-auto mt-2 max-w-[42ch] text-[11.5px] leading-relaxed text-cloud/74">{body}</p>
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-4 rounded-xl bg-sunshine px-4 py-2 text-[11.5px] font-semibold text-graphite"
        >
          {action.label}
        </button>
      ) : null}
    </RefractiveGlassCard>
  );
}

function NotConnected() {
  return (
    <RefractiveGlassCard radius={20} className="p-6">
      <p className="text-[12.5px] font-semibold text-cloud">Rides are not live yet</p>
      <p className="mt-2 text-[12px] leading-relaxed text-cloud/75">
        We are still switching this on for your campus. As soon as it is live, seats posted by other
        students will appear here.
      </p>
      <p className="mt-2 text-[11px] leading-relaxed text-cloud/60">
        Nothing is being shown in the meantime — no sample rides, no placeholder students.
      </p>
    </RefractiveGlassCard>
  );
}

function CampusChip({ campusId }: { campusId?: string | null }) {
  const campus = campusFromId(campusId);
  if (!campus) return null;
  return (
    <span className="rounded-full border border-rim bg-white/[0.05] px-2 py-[2px] text-[9.5px] font-medium text-cloud/76">
      {campus.short}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Explore                                                             */
/* ------------------------------------------------------------------ */

export function ExplorePanel({
  onCompose,
}: {
  onCompose: (prefill?: string) => void;
}) {
  const { user, mode } = useAuth();
  const [rides, setRides] = useState<RideDoc[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<'all' | 'today' | 'three'>('all');
  const [sort, setSort] = useState<'depart' | 'cheap' | 'seats'>('depart');
  const [visible, setVisible] = useState(9);
  const [watching, setWatching] = useState(false);
  const [boardView, setBoardView] = useState<'rides' | 'requests'>('rides');
  const [requests, setRequests] = useState<RideRequestDoc[]>([]);

  useEffect(() => {
    setWatching(Boolean(loadWatch()));
  }, []);

  const toggleWatch = () => {
    if (watching) {
      saveWatch(null);
      setWatching(false);
      return;
    }
    saveWatch({
      origin: '',
      destination: search.trim(),
      flex: null,
      time: null,
      createdAt: Date.now(),
    });
    setWatching(true);
  };

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setRides([]);
      return;
    }
    return subscribeOpenRides(setRides, setError);
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeOpenRequests(setRequests);
  }, []);

  const handleJoin = async (ride: RideDoc) => {
    if (!user) return;
    setBusyId(ride.id);
    try {
      await joinRide(ride.id, user.uid);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not join that ride.');
    } finally {
      setBusyId(null);
    }
  };

  // Search, filter and sort run on the live snapshot — no extra reads.
  // Dates are compared on the IST calendar day, not on "within 24 hours":
  // the old version had no lower bound, so a ride from yesterday still passed.
  const counts = useMemo(() => {
    const now = Date.now();
    const istDay = (iso: string) =>
      new Date(Date.parse(iso) + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const today = istDay(new Date(now).toISOString());
    const horizon = now + 3 * 24 * 60 * 60 * 1000;
    const all = rides ?? [];
    return {
      all: all.filter((ride) => Date.parse(ride.departAt) >= now - 60 * 60 * 1000).length,
      today: all.filter((ride) => istDay(ride.departAt) === today).length,
      three: all.filter((ride) => {
        const depart = Date.parse(ride.departAt);
        return depart >= now - 60 * 60 * 1000 && depart <= horizon;
      }).length,
    };
  }, [rides]);

  const shown = useMemo(() => {
    const now = Date.now();
    const istDay = (iso: string) =>
      new Date(Date.parse(iso) + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const today = istDay(new Date(now).toISOString());
    const horizon = now + 3 * 24 * 60 * 60 * 1000;

    const list = (rides ?? []).filter((ride) => {
      const haystack = `${ride.origin} ${ride.destination} ${ride.hostName} ${ride.notes ?? ''}`.toLowerCase();
      if (search && !haystack.includes(search.toLowerCase())) return false;

      const depart = Date.parse(ride.departAt);
      if (Number.isNaN(depart)) return false;

      if (range === 'today') return istDay(ride.departAt) === today;
      if (range === 'three') return depart >= now - 60 * 60 * 1000 && depart <= horizon;
      // All: everything still relevant — anything that left over an hour ago is done.
      return depart >= now - 60 * 60 * 1000;
    });

    return list.sort((a, b) => {
      if (sort === 'cheap') return a.totalFare - b.totalFare;
      if (sort === 'seats') return b.totalSeats - b.seatsTaken - (a.totalSeats - a.seatsTaken);
      return a.departAt.localeCompare(b.departAt);
    });
  }, [rides, search, range, sort]);

  const switchBar = (
        <div
          data-tour="boards"
          className="flex gap-1 rounded-full border border-rim p-1 sm:w-fit"
        >
          {([
            ['rides', `Seats offered ${rides?.length ?? 0}`],
            ['requests', `Looking for a ride ${requests.length}`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBoardView(key)}
              aria-pressed={boardView === key}
              className={`rounded-full px-3 py-1.5 text-[10.5px] font-semibold transition-colors ${
                boardView === key ? 'bg-sunshine text-graphite' : 'text-cloud/70 hover:text-cloud'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
  );

  const requestsBoard = (
          <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
            {requests.length === 0 ? (
              <RefractiveGlassCard radius={20} className={cardClass}>
                <p className="text-[12px] text-cloud/75">
                  Nobody has asked for a seat yet. If you need one, say so in Pilot — hosts see it here.
                </p>
              </RefractiveGlassCard>
            ) : null}
            {requests.map((request) => (
              <RefractiveGlassCard key={request.id} radius={18} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[12.5px] font-semibold text-cloud">
                    {request.origin} <span className="text-cloud/58">→</span> {request.destination}
                  </p>
                  <CampusChip campusId={request.campus} />
                </div>
                <p className="mt-1 text-[10.5px] text-cloud/74">
                  {formatIST(request.departAt)} · ±{request.flexWindowMinutes}m · {request.seats} seat
                  {request.seats === 1 ? '' : 's'}
                  {request.budget ? ` · up to ${formatRupees(request.budget)}` : ''}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[10.5px] text-cloud/66">{request.name}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onCompose(
                        `ride from ${request.origin} to ${request.destination} on ${request.departAt.slice(0, 10)} at ${formatIST(request.departAt).split(', ').pop()}, ${request.seats} seat(s)`,
                      )
                    }
                    className="rounded-lg bg-sunshine px-2.5 py-1 text-[10.5px] font-semibold text-graphite"
                  >
                    Offer a seat →
                  </button>
                </div>
              </RefractiveGlassCard>
            ))}
          </div>
    );

  if (!isFirebaseConfigured) return <NotConnected />;

  // Signed out is not an error: the rules refuse the read, which is correct.
  if (!user && mode !== 'demo') {
    return (
      <EmptyState
        title="Sign in to see the board"
        body="Rides are only visible to campus accounts. Sign in with your BITS Google account and the live feed appears here."
        action={{ label: 'Sign in', onClick: () => { window.location.href = '/login?next=/app'; } }}
      />
    );
  }

  if (error) {
    return (
      <div className="space-y-3">
        {switchBar}
        <EmptyState
        title="Rides are not loading"
        body="We could not reach the ride board just now. Pull to refresh in a moment — nothing you posted was lost."
        />
      </div>
    );
  }
  if (rides === null) {
    return (
      <RefractiveGlassCard radius={20} className={cardClass}>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-sunshine/30 border-t-sunshine" />
          <span className="text-[11.5px] text-cloud/74">Loading live rides…</span>
        </div>
      </RefractiveGlassCard>
    );
  }
  if (rides.length === 0) {
    // The board being empty is exactly when an alert is worth setting.
    return (
      <div className="space-y-3">
        {switchBar}
        {boardView === 'requests' ? requestsBoard : null}
        {boardView === 'rides' ? <EmptyState
          title="No open rides right now"
          body="Nobody has posted a seat yet. Post yours — it takes one line — and everyone travelling the same way gets matched against it instantly."
          action={{ label: 'Post a ride', onClick: () => onCompose() }}
        /> : null}
        {boardView === 'rides' ? <div className="flex flex-wrap items-center justify-center gap-2">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Where do you want to go? (optional)"
            className="w-full max-w-[260px] rounded-full border border-rim bg-black/30 px-4 py-2 text-[11.5px] text-cloud placeholder:text-cloud/50 focus:border-sunshine/50 focus:outline-none"
          />
          <button
            type="button"
            onClick={toggleWatch}
            aria-pressed={watching}
            className={`rounded-full border px-3.5 py-2 text-[11px] font-medium transition-colors ${
              watching
                ? 'border-sunshine/60 bg-sunshine/15 text-cloud'
                : 'border-rim text-cloud/75 hover:text-cloud'
            }`}
          >
            {watching ? '● Alert on' : '🔔 Alert me when a ride appears'}
          </button>
        </div> : null}
        {watching && boardView === 'rides' ? (
          <p className="text-center text-[10.5px] text-cloud/60">
            We will toast you the moment a matching ride is posted while the app is open.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {switchBar}

      {boardView === 'rides' ? (
      <>
      {/* Controls: search, window, sort */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          data-tour="search"
          placeholder="Search route, host or note…"
          className="w-full rounded-full border border-rim bg-black/30 px-4 py-2 text-[12px] text-cloud placeholder:text-cloud/55 focus:border-sunshine/50 focus:outline-none sm:max-w-[260px]"
        />
        <div className="flex gap-1 rounded-full border border-rim p-1">
          {([
            ['all', 'All'],
            ['today', 'Today'],
            ['three', '3 days'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              aria-pressed={range === key}
              className={`rounded-full px-3 py-1 text-[10.5px] font-semibold transition-colors ${
                range === key ? 'bg-sunshine text-graphite' : 'text-cloud/70 hover:text-cloud'
              }`}
            >
              {label}
              <span className={range === key ? 'ml-1 opacity-70' : 'ml-1 opacity-50'}>
                {counts[key]}
              </span>
            </button>
          ))}
        </div>
        <Menu
          value={sort}
          onChange={setSort}
          options={[
            { value: 'depart', label: 'Soonest first' },
            { value: 'cheap', label: 'Cheapest first' },
            { value: 'seats', label: 'Most seats' },
          ]}
        />
        <button
          type="button"
          onClick={toggleWatch}
          aria-pressed={watching}
          title="Tell me when a ride matching this search appears"
          className={`rounded-full border px-3 py-1.5 text-[10.5px] font-medium transition-colors ${
            watching
              ? 'border-sunshine/60 bg-sunshine/15 text-cloud'
              : 'border-rim text-cloud/70 hover:text-cloud'
          }`}
        >
          {watching ? '● Alert on' : '🔔 Alert me'}
        </button>
        <span className="text-[10.5px] text-cloud/55 sm:ml-auto">
          {shown.length} of {rides.length} open
        </span>
      </div>

      {watching ? (
        <p className="text-[10.5px] leading-relaxed text-cloud/60">
          Alert on for{' '}
          <span className="text-cloud/85">
            {search.trim() ? `“${search.trim()}”` : 'every new ride'}
          </span>{' '}
          — we will toast you when a matching ride is posted while the app is open.
        </p>
      ) : null}

      {/* Bounded list: the page never grows, this box scrolls */}
      <div className="max-h-[520px] overflow-y-auto pr-1">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.slice(0, visible).map((ride) => {
            const seatsLeft = Math.max(0, ride.totalSeats - ride.seatsTaken);
            const heads = Math.max(1, ride.seatsTaken + 1);
            const split = splitFare(ride.totalFare, heads, 1);
            const isHost = user?.uid === ride.hostId;
            const isRider = Boolean(user && ride.riderIds.includes(user.uid));

            return (
              <RefractiveGlassCard key={ride.id} radius={20} className={cardClass}>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-sunshine px-2.5 py-[3px] text-[10px] font-bold text-graphite">
                    {seatsLeft} seat{seatsLeft === 1 ? '' : 's'} left
                  </span>
                  <CampusChip campusId={ride.hostCampus} />
                </div>

                <p className="mt-2.5 text-[13.5px] font-semibold leading-snug text-cloud">
                  {ride.origin} <span className="text-cloud/58">→</span> {ride.destination}
                </p>
                <p className="mt-1 text-[11px] text-cloud/74">
                  {formatIST(ride.departAt)} · {formatWindow(ride.flexWindowMinutes)}
                </p>
                <p className="mt-2.5 text-[11px] text-cloud/66">
                  {ride.hostName} · {VEHICLE_LABEL[ride.vehicle] ?? ride.vehicle}
                </p>

                <div className="mt-3 flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-cloud">
                    {formatRupees(split.perPerson)}
                    <span className="ml-1 text-[10px] font-normal text-cloud/62">each</span>
                  </p>

                  {isHost ? (
                    <span className="text-[10px] uppercase tracking-wider text-cloud/58">yours</span>
                  ) : isRider ? (
                    <span className="text-[10px] uppercase tracking-wider text-success/80">joined</span>
                  ) : (
                    <button
                      type="button"
                      disabled={!user || seatsLeft === 0 || busyId === ride.id}
                      onClick={() => handleJoin(ride)}
                      className="rounded-lg bg-sunshine px-3 py-1.5 text-[11px] font-semibold text-graphite disabled:opacity-50"
                    >
                      {busyId === ride.id ? 'Joining…' : seatsLeft === 0 ? 'Full' : 'Join'}
                    </button>
                  )}
                </div>
                {!user && mode !== 'demo' ? (
                  <p className="mt-2 text-[10px] text-cloud/56">
                    <Link href="/login" className="underline underline-offset-2">
                      Sign in
                    </Link>{' '}
                    to lock a seat.
                  </p>
                ) : null}
              </RefractiveGlassCard>
            );
          })}
        </div>

        {shown.length === 0 ? (
          <p className="py-6 text-center text-[11.5px] text-cloud/60">
            Nothing matches that search. Try a different route or widen the window.
          </p>
        ) : null}

        {shown.length > visible ? (
          <button
            type="button"
            onClick={() => setVisible((value) => value + 9)}
            className="mt-3 w-full rounded-xl border border-rim py-2 text-[11.5px] text-cloud/75 hover:text-cloud"
          >
            Show more ({shown.length - visible} left)
          </button>
        ) : null}
      </div>
      </>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Post a ride                                                         */
/* ------------------------------------------------------------------ */

const DEFAULT_TIME = '09:00';

function tomorrowInIST(): string {
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

interface Draft {
  origin: string;
  destination: string;
  date: string;
  time: string;
  flex: string;
  seats: string;
  fare: string;
  luggage: string;
  vehicle: string;
  notes: string;
}

function blankDraft(): Draft {
  return {
    origin: 'Pilani Campus',
    destination: '',
    date: tomorrowInIST(),
    time: '09:00',
    flex: '60',
    seats: '4',
    fare: '',
    luggage: '2',
    vehicle: 'SU_CAB',
    notes: '',
  };
}

/** Numbers are held as strings so typing "0" then "9" gives 09, not 90. */
function num(value: string, fallback = 0): number {
  const parsed = Number.parseInt(value.replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function AiDropPanel({
  initialPrompt,
  onPublished,
}: {
  initialPrompt?: string;
  onPublished?: () => void;
} = {}) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [prompt, setPrompt] = useState('');
  const [ai, setAi] = useState<{
    status: 'idle' | 'parsing' | 'done' | 'needs' | 'refused' | 'error';
    needs?: string[];
    confidence?: number;
    uncertain?: string[];
  }>({ status: 'idle' });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [manual, setManual] = useState(false);
  const [wants, setWants] = useState<'offer' | 'need'>('offer');
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [board, setBoard] = useState<RideDoc[]>([]);
  const [matches, setMatches] = useState<string[]>([]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeOpenRides(setBoard);
  }, []);

  const showForm = Boolean(draft) || manual;
  const form = draft ?? blankDraft();

  const setField = (key: keyof Draft, value: string) =>
    setDraft((current) => ({ ...(current ?? blankDraft()), [key]: value }));

  const pushMessage = (role: 'user' | 'assistant', text: string) =>
    setMessages((current) => [...current, { role, text }]);

  const runParse = async (payload: { text?: string; imageBase64?: string; mimeType?: string }) => {
    pushMessage('user', payload.text ?? '📎 Ticket');
    setAi({ status: 'parsing' });

    try {
      const response = await fetch('/api/parse-ride', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          // Continuous control: the model patches the draft already on screen.
          draft: draft
            ? {
                origin: draft.origin,
                destination: draft.destination,
                date: draft.date,
                time: draft.time,
                flexWindowMinutes: num(draft.flex, 60),
                seats: num(draft.seats, 1),
                luggage: num(draft.luggage, 0),
                vehicle: draft.vehicle,
                fare: draft.fare ? num(draft.fare) : null,
                notes: draft.notes,
              }
            : null,
          history: messages.slice(-6),
          rides: board.slice(0, 40).map((ride) => ({
            id: ride.id,
            origin: ride.origin,
            destination: ride.destination,
            departAt: ride.departAt,
            seatsLeft: Math.max(0, ride.totalSeats - ride.seatsTaken),
            perHead: splitFare(ride.totalFare, Math.max(1, ride.seatsTaken + 1), 1).perPerson,
            host: ride.hostName,
            vehicle: ride.vehicle,
          })),
        }),
      });

      const data = (await response.json()) as {
        inScope?: boolean;
        reply?: string;
        needs?: string[];
        draft?: {
          origin: string;
          destination: string;
          direction: string;
          date: string;
          time: string;
          flexWindowMinutes: number;
          seats: number;
          luggage: number;
          vehicle: string;
          fare?: number | null;
          notes: string;
        } | null;
        confidence?: number;
        uncertainFields?: string[];
        matches?: string[];
        message?: string;
      };

      if (!response.ok) {
        const text = data.message ?? 'Pilot could not answer that. Try again.';
        pushMessage('assistant', text);
        setAi({ status: 'error' });
        return;
      }

      pushMessage('assistant', data.reply ?? 'Got it.');
      setMatches((data.matches ?? []).filter((id) => board.some((ride) => ride.id === id)));

      if (data.inScope === false) {
        setAi({ status: 'refused' });
        return;
      }
      if (data.needs?.length) {
        setAi({ status: 'needs', needs: data.needs });
        return;
      }
      if (!data.draft) {
        setAi({ status: 'done' });
        return;
      }

      setDraft({
        origin: data.draft.origin,
        destination: data.draft.destination,
        date: data.draft.date,
        time: data.draft.time,
        flex: String(data.draft.flexWindowMinutes ?? 60),
        seats: String(data.draft.seats ?? 1),
        fare: data.draft.fare ? String(data.draft.fare) : '',
        luggage: String(data.draft.luggage ?? 0),
        vehicle: data.draft.vehicle,
        notes: data.draft.notes ?? '',
      });
      setAi({
        status: 'done',
        confidence: data.confidence,
        uncertain: data.uncertainFields ?? [],
      });
    } catch {
      pushMessage('assistant', 'I could not reach the server. Check your connection.');
      setAi({ status: 'error' });
    }
  };

  const send = () => {
    const text = prompt.trim();
    if (!text) return;
    setPrompt('');            // clear immediately, not after the round trip
    void runParse({ text });
  };

  const parseTicket = async (file: File | null | undefined) => {
    if (!file) return;
    const problem = validateTicket(file);
    if (problem) {
      setNotice({ tone: 'err', text: problem });
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(new Error('read failed'));
      reader.readAsDataURL(file);
    }).catch(() => '');
    if (!base64) {
      setNotice({ tone: 'err', text: 'Could not read that file.' });
      return;
    }
    await runParse({ imageBase64: base64, mimeType: file.type });
  };

  const publish = async () => {
    if (!user || !draft) return;
    if (!draft.destination.trim()) {
      setNotice({ tone: 'err', text: 'Where is this ride going? Add a destination.' });
      return;
    }
    setPublishing(true);
    setNotice(null);

    try {
      const targetTime = new Date(`${draft.date}T${draft.time}:00+05:30`).toISOString();
      const intent: RideIntent = {
        role: 'HOST',
        origin: draft.origin.trim() || 'Pilani Campus',
        destination: draft.destination.trim(),
        direction: /pilani/i.test(draft.origin) ? 'FROM_PILANI' : 'TO_PILANI',
        date: draft.date,
        targetTime,
        flexWindowMinutes: Math.min(240, num(draft.flex, 60)),
        seatsAvailable: Math.max(1, Math.min(6, num(draft.seats, 4))),
        luggageCount: Math.min(8, num(draft.luggage, 0)),
        vehiclePreference: draft.vehicle as RideIntent['vehiclePreference'],
        notes: draft.notes.slice(0, 280),
      };

      if (wants === 'need') {
        await createRequest(
          {
            uid: user.uid,
            name: user.displayName ?? nameFromEmail(user.email),
            campus: campusFromEmail(user.email)?.id ?? null,
          },
          {
            origin: intent.origin,
            destination: intent.destination,
            departAt: intent.targetTime,
            flexWindowMinutes: intent.flexWindowMinutes,
            seats: Math.max(1, Math.min(4, num(draft.seats, 1))),
            budget: draft.fare ? Math.min(50000, num(draft.fare, 0)) : null,
            notes: draft.notes,
          },
        );
        setNotice({ tone: 'ok', text: 'Request posted. Hosts will see it under Looking for a ride.' });
      } else {
        await publishRide(
          intent,
          {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL ?? null,
          },
          {
            totalFare: Math.min(50000, num(draft.fare, 0)),
            luggageCapacity: Math.min(8, num(draft.luggage, 0)),
            notes: draft.notes,
          },
        );
        setNotice({ tone: 'ok', text: 'Published. It is live in Explore now.' });
      }
      setDraft(null);
      setManual(false);
      setMessages([]);
      onPublished?.();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not publish.';
      setNotice({
        tone: 'err',
        text: /permission/i.test(message)
          ? 'Firestore refused the write. Deploy the latest rules, then try again.'
          : message,
      });
    } finally {
      setPublishing(false);
    }
  };

  const input =
    'w-full rounded-xl border border-rim bg-black/30 px-3 py-2.5 text-[12.5px] text-cloud placeholder:text-cloud/50 focus:border-sunshine/50 focus:outline-none';
  const label = 'mb-1 block text-[9.5px] uppercase tracking-[0.16em] text-cloud/58';

  return (
    <div className="space-y-3">
      <p className="text-[12px] text-cloud/70">
        Tell Pilot what you need — search a ride or post one. It keeps the draft on screen and edits
        whatever you ask.
      </p>

      <RefractiveGlassCard radius={22} className="p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-sunshine text-[11px] font-bold text-graphite">
              P
            </span>
            <span className="text-[11.5px] font-semibold text-cloud">Pilot</span>
            <span className="text-[9.5px] uppercase tracking-[0.14em] text-cloud/50">ride assistant</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setAi({ status: 'idle' });
            }}
            className="text-[9.5px] text-cloud/50 underline decoration-cloud/25 underline-offset-2 hover:text-cloud"
          >
            Clear
          </button>
        </div>

        <div className="mt-3 max-h-[240px] space-y-2 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="flex justify-start">
              <p className="max-w-[85%] rounded-2xl rounded-tl-md border border-rim bg-black/35 px-3 py-2 text-[11.5px] leading-relaxed text-cloud/90">
                Hey! Tell me where you are heading and when — or drop a ticket — and I will set the
                ride up. You can change any field just by saying it.
              </p>
            </div>
          ) : null}

          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
            >
              <p
                className={
                  message.role === 'user'
                    ? 'max-w-[85%] rounded-2xl rounded-br-md bg-sunshine px-3 py-2 text-[11.5px] font-medium leading-relaxed text-graphite'
                    : 'max-w-[85%] rounded-2xl rounded-tl-md border border-rim bg-black/35 px-3 py-2 text-[11.5px] leading-relaxed text-cloud/90'
                }
              >
                {message.text}
              </p>
            </div>
          ))}

          {ai.status === 'parsing' ? (
            <div className="flex justify-start">
              <p className="rounded-2xl rounded-tl-md border border-rim bg-black/35 px-3 py-2 text-[11px] text-cloud/60">
                Pilot is typing…
              </p>
            </div>
          ) : null}
        </div>

        {matches.length > 0 ? (
          <div className="mt-2 space-y-1.5">
            <span className="text-[9.5px] uppercase tracking-[0.14em] text-cloud/55">
              Matches on the board
            </span>
            {matches.map((id) => {
              const ride = board.find((entry) => entry.id === id);
              if (!ride) return null;
              const seatsLeft = Math.max(0, ride.totalSeats - ride.seatsTaken);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onPublished?.();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-rim bg-black/30 px-3 py-2 text-left hover:border-sunshine/40"
                >
                  <span className="text-[11px] text-cloud/90">
                    {ride.origin} → {ride.destination}
                    <span className="ml-2 text-cloud/60">{formatIST(ride.departAt)}</span>
                  </span>
                  <span className="shrink-0 text-[10.5px] text-cloud/70">
                    {seatsLeft} left ·{' '}
                    {formatRupees(splitFare(ride.totalFare, Math.max(1, ride.seatsTaken + 1), 1).perPerson)}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {ai.status === 'needs' && (ai.needs?.length ?? 0) > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[9.5px] uppercase tracking-wider text-warning/85">Still needed</span>
            {(ai.needs ?? []).map((field) => (
              <span
                key={field}
                className="rounded-full border border-warning/40 bg-warning/10 px-2 py-[3px] text-[10px] font-medium text-warning/90"
              >
                {field}
              </span>
            ))}
          </div>
        ) : null}

        {ai.status === 'done' && ai.confidence !== undefined ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-sunshine px-2.5 py-[3px] text-[10px] font-bold text-graphite">
              {Math.round((ai.confidence ?? 0) * 100)}% confident
            </span>
            {(ai.uncertain ?? []).slice(0, 4).map((field) => (
              <span
                key={field}
                className="rounded-full border border-warning/35 bg-warning/10 px-2 py-[3px] text-[10px] text-warning/85"
              >
                check {field}
              </span>
            ))}
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
          className="mt-3 flex items-center gap-2"
        >
          <input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={2000}
            data-tour="pilot"
          placeholder="Search a ride, or describe one to post…"
            className="w-full rounded-full border border-rim bg-black/30 px-4 py-2.5 text-[12.5px] text-cloud placeholder:text-cloud/55 focus:border-sunshine/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={ai.status === 'parsing' || !prompt.trim()}
            className="shrink-0 rounded-full bg-sunshine px-4 py-2.5 text-[12px] font-semibold text-graphite disabled:opacity-45"
          >
            Send
          </button>
          <label
            htmlFor="ai-ticket"
            className="shrink-0 cursor-pointer rounded-full border border-rim px-3.5 py-2.5 text-[11.5px] text-cloud/70"
          >
            Ticket
          </label>
          <input
            id="ai-ticket"
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="sr-only"
            onChange={(event) => {
              void parseTicket(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </form>

        {!showForm ? (
          <button
            type="button"
            onClick={() => setManual(true)}
            className="mt-2 text-[10.5px] text-cloud/55 underline decoration-cloud/25 underline-offset-4 hover:text-cloud"
          >
            Or fill the ride in by hand
          </button>
        ) : null}
      </RefractiveGlassCard>

      {/* The form only exists once there is something to edit. */}
      {showForm ? (
        <div data-tour="draft">
        <RefractiveGlassCard radius={22} className="p-4">
          <div className="mb-3 flex gap-1 rounded-full border border-rim p-1 sm:w-fit">
            {([
              ['offer', 'I am offering seats'],
              ['need', 'I need a seat'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setWants(key)}
                aria-pressed={wants === key}
                className={`rounded-full px-3 py-1.5 text-[10.5px] font-semibold transition-colors ${
                  wants === key ? 'bg-sunshine text-graphite' : 'text-cloud/70 hover:text-cloud'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className={label}>From</span>
              <input
                list="hubs"
                className={input}
                value={form.origin}
                onChange={(event) => setField('origin', event.target.value)}
                placeholder="Anywhere — type it"
              />
            </label>
            <label>
              <span className={label}>To</span>
              <input
                list="hubs"
                className={input}
                value={form.destination}
                onChange={(event) => setField('destination', event.target.value)}
                placeholder="Anywhere — type it"
              />
            </label>
            <datalist id="hubs">
              {HUBS.map((hub) => (
                <option key={hub.id} value={hub.label} />
              ))}
            </datalist>

            <label>
              <span className={label}>Date</span>
              <input
                type="date"
                className={input}
                value={form.date}
                onChange={(event) => setField('date', event.target.value)}
              />
            </label>
            <label>
              <span className={label}>Leaves at (IST)</span>
              <input
                type="time"
                className={input}
                value={form.time}
                onChange={(event) => setField('time', event.target.value)}
              />
            </label>

            <label>
              <span className={label}>Flexible by (minutes)</span>
              <input
                inputMode="numeric"
                className={input}
                value={form.flex}
                onChange={(event) => setField('flex', event.target.value.replace(/[^0-9]/g, ''))}
              />
            </label>
            <label>
              <span className={label}>Seats available</span>
              <input
                inputMode="numeric"
                className={input}
                value={form.seats}
                onChange={(event) => setField('seats', event.target.value.replace(/[^0-9]/g, ''))}
              />
            </label>

            <label>
              <span className={label}>Total cab fare (₹)</span>
              <input
                inputMode="numeric"
                className={input}
                value={form.fare}
                onChange={(event) => setField('fare', event.target.value.replace(/[^0-9]/g, ''))}
                placeholder="e.g. 4000"
              />
            </label>
            <label>
              <span className={label}>Boot fits (trolley bags)</span>
              <input
                inputMode="numeric"
                className={input}
                value={form.luggage}
                onChange={(event) => setField('luggage', event.target.value.replace(/[^0-9]/g, ''))}
              />
            </label>

            <label>
              <span className={label}>Vehicle</span>
              <select
                className={input}
                value={form.vehicle}
                onChange={(event) => setField('vehicle', event.target.value)}
              >
                <option value="SU_CAB" className="bg-ink">SU cab</option>
                <option value="PRIVATE_CAB" className="bg-ink">Private cab</option>
                <option value="AUTO" className="bg-ink">Auto</option>
                <option value="TRAIN_BUS_COMPANION" className="bg-ink">Train / bus companion</option>
              </select>
            </label>
            <label>
              <span className={label}>Note (optional)</span>
              <input
                className={input}
                maxLength={280}
                value={form.notes}
                onChange={(event) => setField('notes', event.target.value)}
                placeholder="Main gate, boot is big, leaving sharp…"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10.5px] text-cloud/60">
              Split preview:{' '}
              {formatRupees(
                splitFare(num(form.fare, 0), Math.max(1, num(form.seats, 1)), 1).perPerson,
              )}{' '}
              per head at {Math.max(1, num(form.seats, 1))} riders
            </p>
            <button
              type="button"
              onClick={() => void publish()}
              disabled={publishing || !user}
              className="rounded-xl bg-sunshine px-4 py-2 text-[12px] font-semibold text-graphite disabled:opacity-50"
            >
              {publishing
                ? 'Saving…'
                : wants === 'need'
                  ? 'Post my request'
                  : 'Publish ride'}
            </button>
          </div>

          {notice ? (
            <p
              className={`mt-2 text-[10.5px] ${
                notice.tone === 'ok' ? 'text-success/90' : 'text-danger/90'
              }`}
            >
              {notice.text}
            </p>
          ) : null}
        </RefractiveGlassCard>
        </div>
      ) : null}
    </div>
  );
}

function RideChat({ rideId, me }: { rideId: string; me: { uid: string; name: string } }) {
  const [messages, setMessages] = useState<RideMessage[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => subscribeRideChat(rideId, setMessages, setError), [rideId]);

  const send = async () => {
    if (!draft.trim()) return;
    setSending(true);
    try {
      await sendRideMessage(rideId, me, draft);
      setDraft('');
    } catch {
      setError('Message did not send. Try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-rim bg-black/25 p-3">
      <div className="max-h-[180px] space-y-1.5 overflow-y-auto pr-1">
        {messages === null ? (
          <p className="text-[10.5px] text-cloud/60">Opening the thread…</p>
        ) : messages.length === 0 ? (
          <p className="text-[10.5px] leading-relaxed text-cloud/60">
            No messages yet. Sort out the pickup point or a delay here — everyone in the ride sees it.
          </p>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={message.authorId === me.uid ? 'flex justify-end' : 'flex justify-start'}
            >
              <div
                className={
                  message.authorId === me.uid
                    ? 'max-w-[80%] rounded-xl rounded-br-sm bg-sunshine px-2.5 py-1.5 text-[10.5px] font-medium text-graphite'
                    : 'max-w-[80%] rounded-xl rounded-bl-sm border border-rim bg-white/[0.06] px-2.5 py-1.5 text-[10.5px] text-cloud/90'
                }
              >
                {message.authorId !== me.uid ? (
                  <span className="mb-0.5 block text-[9px] uppercase tracking-wider text-cloud/50">
                    {message.authorName}
                  </span>
                ) : null}
                {message.text}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-2 flex gap-1.5">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void send();
          }}
          maxLength={500}
          placeholder="Message the ride…"
          className="w-full rounded-full border border-rim bg-black/30 px-3 py-1.5 text-[11px] text-cloud placeholder:text-cloud/55 focus:border-sunshine/50 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={sending || !draft.trim()}
          className="shrink-0 rounded-full bg-sunshine px-3 py-1.5 text-[10.5px] font-semibold text-graphite disabled:opacity-45"
        >
          Send
        </button>
      </div>
      {error ? <p className="mt-1 text-[10px] text-danger/85">{error}</p> : null}
    </div>
  );
}

export function MyRidesPanel() {
  const { user } = useAuth();
  const [rides, setRides] = useState<RideDoc[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openChat, setOpenChat] = useState<string | null>(null);
  const [reporting, setReporting] = useState<{ rideId: string; againstUid?: string } | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !user) {
      setRides([]);
      return;
    }
    return subscribeMyRides(user.uid, setRides, setError);
  }, [user]);

  // Sign-in first: it is the actionable message, and it stays true whether or
  // not the data source is configured.
  if (!user) {
    return (
      <EmptyState
        title="Sign in to see your rides"
        body="Your hosted and joined rides live against your campus account."
      />
    );
  }
  if (!isFirebaseConfigured) return <NotConnected />;
  if (rides === null) {
    return (
      <RefractiveGlassCard radius={20} className={cardClass}>
        <span className="text-[11.5px] text-cloud/74">Loading your rides…</span>
      </RefractiveGlassCard>
    );
  }
  if (rides.length === 0) {
    return (
      <EmptyState
        title="No rides yet"
        body="Publish the ride you are already taking, or join one from Explore. Everything you join shows up here with the live seat count."
      />
    );
  }

  return (
    <div className="space-y-3">
      {rides.map((ride) => {
        const isHost = ride.hostId === user.uid;
        const heads = Math.max(1, ride.seatsTaken + (isHost ? 1 : 0));
        const split = splitFare(ride.totalFare, heads, 1);
        const invite = buildWhatsAppInvite({
          origin: ride.origin,
          destination: ride.destination,
          departAt: ride.departAt,
          riders: [ride.hostName, ...(isHost ? [] : ['You'])],
          perPerson: split.perPerson,
          vehicleLabel: VEHICLE_LABEL[ride.vehicle],
        });

        return (
          <RefractiveGlassCard key={ride.id} radius={20} className={cardClass} >
            <div data-tour={isHost ? 'rides' : undefined} className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-sunshine/80">
                  {isHost ? 'Hosting' : 'Joined'} · {ride.seatsTaken}/{ride.totalSeats} seats taken
                </p>
                <p className="mt-1.5 text-[14px] font-semibold text-cloud">
                  {ride.origin} → {ride.destination}
                </p>
                <p className="mt-1 text-[11px] text-cloud/74">
                  {formatIST(ride.departAt)} · {VEHICLE_LABEL[ride.vehicle]}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[16px] font-semibold text-cloud">{formatRupees(split.perPerson)}</p>
                <p className="text-[10px] text-cloud/62">per head</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setReporting({
                    rideId: ride.id,
                    againstUid: ride.hostId === user?.uid ? ride.riderIds[0] : ride.hostId,
                  })
                }
                className="rounded-lg border border-rim/70 px-3 py-1.5 text-[11px] text-cloud/55 hover:text-cloud/80"
              >
                Report
              </button>
              {ride.hostId === user?.uid && ride.riderIds.length === 0 ? (
                <span className="rounded-lg border border-rim/60 px-3 py-1.5 text-[11px] text-cloud/45">
                  Chat opens when someone joins
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenChat(openChat === ride.id ? null : ride.id)}
                  className="rounded-lg border border-rim px-3 py-1.5 text-[11px] text-cloud/75"
                >
                  {openChat === ride.id ? 'Hide chat' : 'Chat'}
                </button>
              )}
              <a
                href={invite}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-sunshine px-3 py-1.5 text-[11px] font-semibold text-graphite"
              >
                WhatsApp invite
              </a>
              {isHost ? (
                <button
                  type="button"
                  onClick={() => void cancelRide(ride.id)}
                  className="rounded-lg border border-danger/35 px-3 py-1.5 text-[11px] text-danger/85"
                >
                  Cancel ride
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void leaveRide(ride.id, user.uid)}
                  className="rounded-lg border border-rim px-3 py-1.5 text-[11px] text-cloud/76"
                >
                  Leave seat
                </button>
              )}
            </div>

            {openChat === ride.id ? (
              <RideChat
                rideId={ride.id}
                me={{
                  uid: user.uid,
                  name: user.displayName ?? user.email ?? 'Student',
                }}
              />
            ) : null}
          </RefractiveGlassCard>
        );
      })}
      {error ? <p className="text-[11px] text-danger/80">{error}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export function ProfilePanel() {
  const { user, mode, role, signOut } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ displayName: '', hostel: '', pickupPoint: '' });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeMyProfile(user.uid, (next) => {
      setProfile(next);
      if (next) {
        setDraft({
          displayName: next.displayName,
          hostel: next.hostel ?? '',
          pickupPoint: next.pickupPoint ?? '',
        });
      }
    });
  }, [user]);

  const campus = useMemo(
    () => campusFromEmail(user?.email ?? null) ?? campusFromId(profile?.campus),
    [user, profile],
  );

  const displayName =
    profile?.displayName?.trim() ||
    user?.displayName?.trim() ||
    (user?.email ? nameFromEmail(user.email) : 'Not signed in');

  if (!user) {
    return (
      <EmptyState
        title="Not signed in"
        body="Sign in with your campus Google account to see your profile, hostel and ride history."
        action={{ label: 'Sign in', onClick: () => { window.location.href = '/login'; } }}
      />
    );
  }

  const save = async () => {
    setSaving(true);
    try {
      // The name is Google's; only the hostel and pickup point are ours to edit.
      await updateStudentProfile(user.uid, {
        hostel: draft.hostel.trim(),
        pickupPoint: draft.pickupPoint.trim(),
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const input =
    'w-full rounded-xl border border-rim bg-black/25 px-3 py-2 text-[12px] text-cloud focus:border-sunshine/50 focus:outline-none';

  return (
    <div className="grid gap-3 lg:grid-cols-2" data-tour="profile">
      <RefractiveGlassCard radius={22} className="p-5">
        <div className="flex items-center gap-3">
          {user.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-full border border-rim object-cover"
            />
          ) : (
            <div className="grid h-12 w-12 place-items-center rounded-full bg-sunshine text-[15px] font-bold text-graphite">
              {initialsOf(displayName)}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-cloud">{displayName}</p>
            <p className="truncate text-[11px] text-cloud/70">{user.email}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1D9BF0]/50 bg-[#1D9BF0]/15 px-2.5 py-1 text-[10px] font-semibold text-[#8CCDF9]">
            <svg viewBox="0 0 24 24" aria-hidden className="h-3 w-3" fill="#1D9BF0">
              <path d="M12 1.5l2.6 2.1 3.3-.3 1 3.2 3 1.5-1 3.2 1.7 2.8-2.4 2.3.3 3.3-3.2 1-1.5 3-3.2-1-2.8 1.7-2.3-2.4-3.3.3-1-3.2-3-1.5 1-3.2L1.5 12l2.4-2.3-.3-3.3 3.2-1 1.5-3 3.2 1z" />
              <path d="M10.6 15.9l-3.2-3.2 1.5-1.5 1.7 1.7 4.5-4.5 1.5 1.5z" fill="#0A1020" />
            </svg>
            BITS verified
          </span>
          {campus ? (
            <span className="rounded-full border border-rim bg-white/[0.05] px-2.5 py-1 text-[10px] font-medium text-cloud/80">
              {campus.label} · {campus.city}
            </span>
          ) : null}
          {mode === 'admin' && role === 'admin' ? (
            <Link
              href="/admin"
              className="rounded-full border border-rim bg-white/[0.05] px-2.5 py-1 text-[10px] font-medium text-cloud/80"
            >
              Admin
            </Link>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { label: 'Rides', value: profile?.ridesCompleted ?? 0 },
            { label: 'No-shows', value: profile?.noShows ?? 0 },
            {
              label: 'Reliability',
              value: Math.max(
                0,
                Math.min(100, 100 - (profile?.noShows ?? 0) * 12),
              ),
            },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-rim bg-black/20 px-2.5 py-2">
              <p className="text-[16px] font-semibold leading-none text-cloud">{stat.value}</p>
              <p className="mt-1 text-[9.5px] uppercase tracking-wider text-cloud/58">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          {editing ? (
            <>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="rounded-lg bg-sunshine px-3 py-1.5 text-[11px] font-semibold text-graphite disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-rim px-3 py-1.5 text-[11px] text-cloud/76"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              disabled={!isFirebaseConfigured}
              className="rounded-lg border border-rim px-3 py-1.5 text-[11px] text-cloud/82 disabled:opacity-40"
            >
              Edit details
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="ml-auto rounded-lg border border-rim px-3 py-1.5 text-[11px] text-cloud/70"
          >
            Sign out
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('pilot:tour'))}
            className="rounded-lg border border-rim px-3 py-1.5 text-[11px] text-cloud/80 hover:border-sunshine/45 hover:text-cloud"
          >
            Replay the tour
          </button>
          <a
            href="mailto:saparia2008@gmail.com?subject=BITS%20Carpool%20support"
            className="rounded-lg border border-rim px-3 py-1.5 text-[11px] text-cloud/80 hover:border-sunshine/45 hover:text-cloud"
          >
            Contact us
          </a>
          <span className="text-[10px] text-cloud/45">saparia2008@gmail.com</span>
        </div>
      </RefractiveGlassCard>

      <RefractiveGlassCard radius={22} className="p-5">
        <p className="text-[10px] uppercase tracking-[0.16em] text-cloud/58">Defaults</p>

        {editing ? (
          <div className="mt-3 space-y-2.5">
            <label className="block">
              <span className="mb-1 block text-[10px] text-cloud/62">Display name</span>
              <input
                className={input}
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] text-cloud/62">Hostel</span>
              <input
                className={input}
                placeholder="Bhagirath, Krishna…"
                value={draft.hostel}
                onChange={(e) => setDraft({ ...draft, hostel: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] text-cloud/62">Default pickup</span>
              <input
                className={input}
                placeholder="Main gate, Gandhi circle…"
                value={draft.pickupPoint}
                onChange={(e) => setDraft({ ...draft, pickupPoint: e.target.value })}
              />
            </label>
          </div>
        ) : (
          <dl className="mt-3 space-y-2 text-[11.5px]">
            <div className="flex justify-between gap-4">
              <dt className="text-cloud/62">Hostel</dt>
              <dd className="text-cloud/75">{profile?.hostel || 'Not set'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-cloud/62">Pickup</dt>
              <dd className="text-cloud/75">{profile?.pickupPoint || 'Main gate'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-cloud/62">Campus</dt>
              <dd className="text-cloud/75">{campus?.label ?? 'Unknown'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-cloud/62">Session</dt>
              <dd className="text-cloud/75">
                {mode === 'admin' ? 'Verified server session' : mode === 'demo' ? 'Demo (unverified)' : '—'}
              </dd>
            </div>
          </dl>
        )}

        <p className="mt-4 text-[10px] leading-relaxed text-cloud/56">
          Your name and photo come from Google. Nothing here is editable on the server side —
          Firestore rules pin every write to your own uid.
        </p>

        <p className="mt-3 text-[10px] leading-relaxed text-cloud/56">
          Campuses supported:{' '}
          {CAMPUSES.map((entry) => entry.short).join(' · ')}
        </p>
      </RefractiveGlassCard>
    </div>
  );
}
