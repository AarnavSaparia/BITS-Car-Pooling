# Security audit — the "what a hacker tries" list

Run on the production build with 100 simulated clients firing ~1,100 requests
across 24 vectors (see `docs/SECURITY.md` for the controls themselves). "Fixed"
means the code changed in this pass; "held" means the attempt was already
refused and the test proved it.

| # | Attack | What happens | Status |
|---|---|---|---|
| 1 | Type `/admin` | Middleware redirects to `/login` without a session cookie; with a session, a **server** layout verifies the cookie and the `ADMIN_EMAILS` role before any markup renders | fixed (was client-only) |
| 2 | Change the ID in the URL | No object is fetched by a client-supplied id: rides come from a rules-filtered query, tickets live at `tickets/<uid>/…`, and `users/{uid}` is now readable **only by its owner** (it used to be readable by any campus user — email enumeration) | fixed |
| 3 | API key in the browser | `GEMINI_API_KEY` and `FIREBASE_ADMIN_*` are server-only; a grep of `.next/static` for the key material returns nothing. `NEXT_PUBLIC_FIREBASE_*` are public identifiers by design | held |
| 4 | Edit the price | A host can set their own fare (it is their cab). A rider's update may only touch `riderIds`, `seatsTaken`, `updatedAt` — `totalFare` is not in the allowed diff | held |
| 5 | Order −1 items | Rules reject `totalSeats` outside 1–6, `seatsTaken < 0`, `totalFare < 0` or `> 50000`, `luggageCapacity` outside 0–8, `flexWindowMinutes` outside 0–240 | held |
| 6 | Fake a payment | There is no payment path at all — no card fields, no checkout, no webhook. Fares are settled between students, in cash or UPI, outside the app | n/a by design |
| 7 | Redeem it 100 times | Replaying a join used to add a seat every call. Rules now require the uid to be absent, `riderIds` to grow by exactly one, and `seatsTaken == previous + 1` | fixed |
| 8 | Make yourself admin | Role comes from the server's `ADMIN_EMAILS`, never from a document. `users/{uid}` writes are limited to a fixed field list — no `role`, no `admin` | held |
| 9 | Guess the login code | There is no code. The route accepts a Firebase ID token, verifies it with the Admin SDK, and is limited to 10 attempts/minute | held |
| 10 | Prompt-inject the AI | The model's output is parsed against a strict schema; nothing it returns is executed or rendered as HTML, and it can only pre-fill form fields the user reviews. Worst case is a wrong route in a form | held (see note) |
| 11 | Script in the username | No `dangerouslySetInnerHTML` anywhere in the app; React escapes names, notes and parsed fields. The name is also capped at 80 characters in rules | held |
| 12 | Upload a non-photo | Client checks type and size; Storage rules enforce 5 MB and four content types; the parser now sniffs magic bytes, so a zip renamed `.png` is refused with 415 before it costs a token | fixed (server-side sniff added) |
| 13 | `.env` in Git | `.env` and `.env.local` are ignored, `.env.example` ships empty values, and the delivered zip contains no env file (checked) | held |
| 14 | Query the database | Firestore, not SQL — no string concatenation to inject into. Reads are bounded by rules; `users` is owner-only, `auditLog` needs an admin claim, everything else is closed | fixed (users read) |

## Live results

```
100 virtual clients · 24 vectors · 1,142 requests
unexpected 5xx .......... 0
network errors/timeouts .. 0
server after the storm ... /login 200, /terms 200
RESULT: PASS
```

Observed statuses, by design: `307` for `/app` and `/admin` unauthenticated,
`404` for traversal and unknown routes, `405` for `PUT` on a page, `400` for an
empty parse body, `415` for a disguised upload, `429` once a budget is spent.

## Findings that were real

1. **`users/{uid}` was world-readable to any campus account.** Any student could
   have listed every email. Now owner-only; ride cards carry the host's name and
   campus denormalised, so nothing else needed that read.
2. **Join replay inflated `seatsTaken`.** `increment(1)` with no idempotence: a
   script could fill a cab in one loop. Rules now pin it to one seat per account.
3. **`hostName` was client-supplied.** A student could post under another
   student's name. Rules now compare it to their own profile document.
4. **`/admin` was gated in the browser only.** A layout now verifies the session
   cookie server-side before the page renders.
5. **Upload type was taken from the client's `mimeType`.** Magic-byte sniffing
   now runs server-side.
6. **Rate limits were keyed on `X-Forwarded-For`.** Rotating the header reset the
   bucket: 80 requests, 80 × `200`. Signed-in callers are now keyed on a hash of
   their session cookie — the same test returns 60 × `200` then 20 × `429`.

## Residual risks (documented, not fixed)

- **Anonymous callers can still spoof `X-Forwarded-For`.** Deploy behind a proxy
  that overwrites it (Vercel, Cloud Run, nginx `proxy_set_header`) and the IP
  bucket becomes meaningful again. Until then, treat the anonymous limit as a
  speed bump, not a wall.
- **The limiter is in-memory and per instance.** It resets on deploy and does not
  share state. Swap `lib/rate-limit.ts` for Upstash Redis before scaling out.
- **No CSRF token** on `POST /api/auth/session`. Mitigated by `SameSite=Lax` and
  by requiring a valid Firebase ID token in the body; add a double-submit token
  when rides become writable in bulk.
- **Firestore rules were not exercised against the emulator here** (no Java in
  this sandbox). Deploy with `npm run deploy:rules` and run the rules unit tests
  before launch.
- **No App Check / bot protection** on sign-in beyond the rate limit.
