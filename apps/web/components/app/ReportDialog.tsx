'use client';

import { useState } from 'react';

/**
 * Report a trip.
 *
 * Deliberately plain and calm: a student filing a harassment report is not in
 * the mood for glass and animation. Categories that imply a safety issue are
 * escalated to the alert channel server-side.
 */

const CATEGORIES = [
  { id: 'no-show', label: 'Nobody turned up' },
  { id: 'unsafe-driving', label: 'Unsafe driving' },
  { id: 'harassment', label: 'Harassment or abuse' },
  { id: 'fare-dispute', label: 'Fare disagreement' },
  { id: 'wrong-ride', label: 'Wrong ride or route' },
  { id: 'other', label: 'Something else' },
];

export function ReportDialog({
  rideId,
  againstUid,
  onClose,
}: {
  rideId?: string;
  againstUid?: string;
  onClose: () => void;
}) {
  const [category, setCategory] = useState('no-show');
  const [detail, setDetail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async () => {
    setState('sending');
    setMessage('');
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rideId, againstUid, category, detail }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        setState('error');
        setMessage(data.message ?? 'Could not send that. Try again.');
        return;
      }
      setState('done');
    } catch {
      setState('error');
      setMessage('Could not reach the server.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-4">
      <div className="w-full max-w-[440px] rounded-2xl border border-rim bg-[#0B0F19] p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[14px] font-semibold text-cloud">Report a problem</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[12px] text-cloud/50 hover:text-cloud"
          >
            ✕
          </button>
        </div>

        {state === 'done' ? (
          <>
            <p className="mt-3 text-[12px] leading-relaxed text-cloud/80">
              Sent. An admin sees it with the ride details and your account, and can follow up.
              You can close this now.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-xl bg-sunshine py-2 text-[12px] font-semibold text-graphite"
            >
              Close
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-[11px] text-cloud/60">
              Goes to the campus admin, not to the other student. Include what happened.
            </p>

            <div className="mt-3 grid gap-1.5">
              {CATEGORIES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setCategory(option.id)}
                  aria-pressed={category === option.id}
                  className={`rounded-lg border px-3 py-2 text-left text-[11.5px] transition-colors ${
                    category === option.id
                      ? 'border-sunshine/60 bg-sunshine/15 text-cloud'
                      : 'border-rim text-cloud/75 hover:text-cloud'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <textarea
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="What happened?"
              className="mt-3 w-full rounded-xl border border-rim bg-black/30 px-3 py-2 text-[12px] text-cloud placeholder:text-cloud/50 focus:border-sunshine/50 focus:outline-none"
            />

            {message ? <p className="mt-2 text-[10.5px] text-danger/90">{message}</p> : null}

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-rim py-2 text-[11.5px] text-cloud/70"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={state === 'sending' || detail.trim().length < 10}
                className="flex-1 rounded-xl bg-sunshine py-2 text-[11.5px] font-semibold text-graphite disabled:opacity-45"
              >
                {state === 'sending' ? 'Sending…' : 'Send report'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
