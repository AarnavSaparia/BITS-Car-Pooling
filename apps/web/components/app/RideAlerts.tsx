'use client';

import { useEffect, useState } from 'react';
import { subscribeOpenRides } from '@/lib/firebase/rides';
import { loadWatch, newMatches, type RideAlert } from '@/lib/alerts';

/**
 * Watches the live feed for a saved route and surfaces a toast when a ride
 * appears. Mounted once, inside the app shell.
 */
export function RideAlerts() {
  const [toast, setToast] = useState<RideAlert | null>(null);

  useEffect(() => {
    const watch = loadWatch();
    if (!watch) return;

    return subscribeOpenRides((rides) => {
      const fresh = newMatches(watch, rides);
      if (fresh.length === 0) return;
      setToast(fresh[0] ?? null);
      // The bell listens for this and re-reads its local feed.
      window.dispatchEvent(new CustomEvent('ride-alert'));
      window.setTimeout(() => setToast(null), 8000);
    });
  }, []);

  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <div className="pointer-events-auto flex w-full max-w-[380px] items-start gap-3 rounded-2xl border border-sunshine/40 bg-[#0B0F19]/95 px-4 py-3 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sunshine text-[11px] font-bold text-graphite">
          !
        </span>
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold text-cloud">{toast.title}</p>
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-cloud/75">{toast.body}</p>
        </div>
        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label="Dismiss"
          className="ml-auto text-[11px] text-cloud/50 hover:text-cloud"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
