# Security

What is in place, what it actually protects, and what is still missing. Written
to be read before deploying, not after.

## 1. Who can get in

```
Google popup  →  Firebase ID token  →  /api/auth/session  →  HttpOnly cookie  →  middleware gate
```

| Layer | Enforces | File |
|---|---|---|
| Google account | Identity | Firebase Auth (popup) |
| `hd` hint | Google's picker prefers the campus domain | `AuthProvider` (`hd` is a hint only — Google accepts one domain, so it is dropped when several campuses are allowed) |
| Domain check | `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS`, exact match | `lib/auth/domain.ts`, called in `AuthProvider` **and** in the session route |
| Token verification | The token is real and unexpired | `app/api/auth/session/route.ts` (Admin SDK `verifyIdToken(…, true)`) |
| Session cookie | HttpOnly, `SameSite=Lax`, `Secure` in production, 5-day expiry | same route |
| Route gate | `/app` and `/admin` need a cookie | `middleware.ts` |
| Role gate | `/admin` needs a role | `AuthGate` + `ADMIN_EMAILS` |

The domain check runs twice on purpose. The client check is UX; the server check
is the one that counts. A forged request cannot skip it because the server never
trusts the client's claim — it re-reads the email from the *verified* token.

The match is exact, after the last `@`: `a@pilani.bits-pilani.ac.in.evil.com` and
`a@x@pilani.bits-pilani.ac.in` are both rejected. Multi-campus is config, not
code — add domains to the env list and both layers pick them up.

**Demo mode.** Without `FIREBASE_ADMIN_*` the session route returns 503 and the
app falls back to a `__session_demo` marker cookie plus a client-side gate. The
login page and the admin dashboard both say so on screen. Never deploy that way.

## 2. Rate limiting

Fixed window, in-memory, keyed by `route:ip` (`lib/rate-limit.ts`).

| Endpoint | Limit | Why |
|---|---|---|
| `POST /api/auth/session` | 10 / min | Sign-in is the expensive, abusable one |
| any `/api/*` | 60 / min | Blunt instrument against a single client |
| ticket upload (planned) | 12 / min | Storage + AI tokens per call |

Responses carry `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
and, when blocked, `Retry-After` with a `429`.

**What this is not.** It is per process: a restart clears it, and it does not
share state across instances. Before running more than one instance, replace
`rateLimit()` with Upstash Redis or the platform's own limiter — the function is
the only call site, so the swap is one file. There is also no per-account limit
yet; add `route:uid` keys once seats are writable.

## 3. Headers

Set in `middleware.ts` for every page and API response, plus a second static
layer in `next.config.mjs`.

| Header | Value |
|---|---|
| `Content-Security-Policy` | see below |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | camera, mic, geolocation, payment, usb all off |
| `Cross-Origin-Opener-Policy` | `same-origin-allow-popups` (the Google popup needs it) |
| `Strict-Transport-Security` | 2 years, production only |
| `Cache-Control` | `no-store` on all `/api/*` |

### The CSP trade-off, stated honestly

`script-src 'self' 'unsafe-inline'` — no `eval` in production, but inline script
is allowed.

A nonce policy was written first and it **blocked every Next chunk**: these
routes are statically prerendered, and a prerendered page cannot carry a
per-request nonce (the script tags are baked in at build time). That was verified
in a browser, not assumed. Options, in order of strength:

1. Make every route dynamic (`export const dynamic = 'force-dynamic'`) and go
   back to `'nonce-…' 'strict-dynamic'`. Costs the static cache.
2. Keep the pages static and keep `'unsafe-inline'` (current).
3. Move to a platform that injects nonces at the edge.

`connect-src` is an allowlist: Firebase Auth, Firestore, Storage, Google APIs and
`self` only. `frame-ancestors 'none'` and `object-src 'none'` are absolute.

## 4. Storage

`storage.rules` is the only real check on a ticket:

- path is `tickets/<uid>/<file>`, and `request.auth.uid` must equal `<uid>`;
- 5 MB maximum;
- content type limited to png, jpeg, webp, pdf;
- owner can read and delete, nobody can update, everything else is closed.

The client-side validator in `lib/firebase/storage.ts` exists to fail fast, not to
protect anything.

`firestore.rules` pins rides to `hostId == auth.uid`, seat locks to
`userId == auth.uid` with 1–4 seats, chat messages to 500 characters, and closes
every other path. Admin claims come from a Cloud Function, never from a client.

## 5. Not done yet

- **Server-side role enforcement for `/admin`** is client-side in demo mode. With
  Admin credentials the role comes from `ADMIN_EMAILS` in the session route, but
  the page itself is still a client component. Move the check into a server
  component or a route handler before it guards anything real.
- **No CSRF token** on `POST /api/auth/session`. It is mitigated by
  `SameSite=Lax` and by the fact that the body must contain a valid ID token.
  Add a double-submit token when rides become writable.
- **No audit sink.** The admin log is a fixture; `console.error` in `error.tsx`
  is the only sink. Wire Sentry or Cloud Logging in Step 4.
- **No bot protection** on sign-in beyond the rate limit (Firebase App Check is
  the natural next step).
- **No dependency scanning** in CI (`npm audit` is available, not wired).


## 5b. Founder exception (opt-in)

`NEXT_PUBLIC_OWNER_EMAILS` lists personal addresses that may sign in despite not
being on a campus domain, and that are treated as admin. It exists because the
project owner has no campus account; it is the only hole in the "students only"
rule and it is deliberately narrow:

- the list is checked in `isAllowedEmail()`, used by both the client gate and
  `/api/auth/session` against the **verified** token — never from client state;
- `isCampusEmail()` still returns false for those addresses, so the campus badge
  and anything that means "is a student" stay honest;
- `adminEmails()` unions `ADMIN_EMAILS` with the owner list, so an owner is admin
  without a second setting;
- every owner sign-in logs `[auth] owner exception used by …` with the IP;
- `firestore.rules` and `storage.rules` carry the same address, because rules
  cannot read environment variables — **change both places or neither**;
- keep it to one or two addresses. Each one is a full-admin credential that lives
  outside the campus identity system.

## 6. Admin powers

The admin console (`/admin` → console) can remove a student, suspend or restore
one, pre-provision a profile by email, post a ride attributed to any student, and
message everyone or one student.

Every one of those runs through `lib/admin/guard.ts → requireAdmin()`, which
verifies the session cookie with the Admin SDK and checks the email against the
server's `ADMIN_EMAILS`. The Admin SDK bypasses Firestore rules, so this check is
the entire boundary — there is no client-supplied role anywhere.

Guards that exist on purpose:

- an admin cannot delete their own account (`self_delete`);
- every action writes to `auditLog` with the actor's email, the action and the
  target, and the console shows the last 30;
- messages are in-app only — no email or SMS provider is wired up;
- "add user" cannot create a Google account (only Google can), so it
  pre-provisions a profile keyed by email that attaches on first sign-in;
- without `FIREBASE_ADMIN_*` the whole console is read-only and says so.

## 7. Hardening added after the audit

| Control | Where | What it does |
|---|---|---|
| Trusted-proxy detection | `lib/rate-limit.ts` | Only trusts `X-Forwarded-For` when `TRUST_PROXY=true` or a known platform is detected |
| Instance-wide ceiling | `lib/rate-limit.ts` | 600 requests / 10 s per instance, so rotating the per-key identity cannot buy unlimited throughput |
| Pluggable limiter | `setRateLimitStore()` | Swap in Upstash/Redis without touching a call site |
| CSRF (double submit) | `app/api/auth/session/route.ts` | Readable `__csrf` cookie must come back in `x-csrf-token`; `SameSite=Lax` is the second lock |
| Owner sign-in audit | same route | Every owner exception is written to `auditLog` with the IP |
| App Check | `lib/firebase/appcheck.ts` | reCAPTCHA v3 attestation once `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` is set; enforce in the console |
| Self-service deletion | `POST /api/account/delete` | The "delete my data" right the Privacy Policy promises |
| Rules tests | `apps/web/tests/rules.test.mjs` | 16 assertions over users/rides/founder; `npm run test:rules` |
| CI | `.github/workflows/ci.yml` | typecheck, build, `npm audit`, emulator rules tests |

Still the operator's job: rotate the Gemini key, deploy behind a proxy, enforce
App Check in the console, and run the rules tests against the real project.
