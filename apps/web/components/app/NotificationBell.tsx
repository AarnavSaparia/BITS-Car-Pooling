'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { subscribeAnnouncements, subscribeMyNotices, type Notice } from '@/lib/firebase/notifications';
import { clearAlerts, loadAlerts } from '@/lib/alerts';

/**
 * The bell.
 *
 * Realtime notices from two sources — campus announcements and personal notices
 * — merged into one list. "Unread" is the count newer than the last time the
 * panel was opened, kept in localStorage so it survives a reload without needing
 * a read-receipt document per user.
 */

const SEEN_KEY = 'pilot.notices.seen';

export function NotificationBell() {
  const { user, mode } = useAuth();
  const [announcements, setAnnouncements] = useState<Notice[]>([]);
  const [personal, setPersonal] = useState<Notice[]>([]);
  const [rideAlerts, setRideAlerts] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSeenAt(Number(window.localStorage.getItem(SEEN_KEY) ?? 0));
    const refresh = () =>
      setRideAlerts(
        loadAlerts().map((alert) => ({
          id: alert.id,
          title: alert.title,
          body: alert.body,
          at: alert.at,
          from: 'ride-alert',
        })),
      );
    refresh();
    window.addEventListener('ride-alert', refresh);
    return () => window.removeEventListener('ride-alert', refresh);
  }, []);

  useEffect(() => {
    if (!user && mode !== 'demo') return;
    const unsubAnnouncements = subscribeAnnouncements(setAnnouncements, (message) =>
      setNoticeError(message),
    );
    const unsubPersonal = user ? subscribeMyNotices(user.uid, setPersonal) : () => {};
    return () => {
      unsubAnnouncements();
      unsubPersonal();
    };
  }, [user, mode]);

  const notices = useMemo(
    () => [...rideAlerts, ...announcements, ...personal].sort((a, b) => b.at - a.at).slice(0, 12),
    [rideAlerts, announcements, personal],
  );
  const unread = notices.filter((notice) => notice.at > seenAt).length;

  useEffect(() => {
    if (!open) return;
    const stamp = Date.now();
    window.localStorage.setItem(SEEN_KEY, String(stamp));
    clearAlerts();
    setSeenAt(stamp);
    const onClick = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={unread > 0 ? `${unread} new notices` : 'Notices'}
        aria-expanded={open}
        className="relative grid h-9 w-9 place-items-center rounded-full border border-rim bg-white/[0.05] text-cloud/75 transition-colors hover:text-cloud"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="h-4 w-4">
          <path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7" />
          <path d="M10.5 20a2 2 0 0 0 3 0" />
        </svg>
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-sunshine px-1 text-[9px] font-bold text-graphite">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-11 z-50 w-[320px] overflow-hidden rounded-2xl border border-rim bg-[#0B0F19]/95 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)]">
          <p className="border-b border-white/[0.07] px-3 py-2 text-[10px] uppercase tracking-[0.16em] text-cloud/60">
            Notices
          </p>
          <div className="max-h-[320px] overflow-y-auto">
            {notices.length === 0 ? (
              <p className="px-3 py-6 text-center text-[11px] text-cloud/55">
                {noticeError
                  ? 'Notices are unavailable right now. Try again after a refresh.'
                  : 'Nothing yet. Ride updates and campus notices land here.'}
              </p>
            ) : (
              notices.map((notice) => (
                <div key={notice.id} className="border-b border-white/[0.05] px-3 py-2.5 last:border-0">
                  <p className="text-[11.5px] font-semibold text-cloud">{notice.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-cloud/70">{notice.body}</p>
                  <p className="mt-1 text-[9.5px] text-cloud/45">
                    {new Date(notice.at).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                      timeZone: 'Asia/Kolkata',
                    })}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
