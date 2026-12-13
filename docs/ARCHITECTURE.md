# Architecture

BITS Pilani carpool + smart travel matchmaking. One TypeScript core, two clients.

- **Web** — Next.js App Router, Tailwind, Three.js GLSL refraction.
- **Mobile** — Expo + Expo Router, Skia SkSL refraction, Reanimated springs.
- **Shared** — design tokens, Zod ride schemas, the matching engine, the fare engine.

Nothing about a ride is defined twice: a field added to `rideIntentSchema` reaches the AI parser, the web chips and the native chips at the same time.

---

## 1. File tree

```
bits-carpool/
├── package.json                     # npm workspaces + top-level scripts
├── turbo.json                       # task graph (dev / build / typecheck)
├── tsconfig.base.json
├── .env.example                     # Gemini, Supabase, allowed email domain
├── docs/
│   ├── ARCHITECTURE.md              # this file
│   └── SHADERS.md                   # the glass engine, in depth
│
├── packages/shared/                 # ── the single source of truth ──
│   ├── package.json                 # ships TS source, no build step
│   └── src/
│       ├── index.ts                 # barrel
│       ├── theme.ts                 # palette, radius, glass tiers, spring presets
│       ├── types.ts                 # RideDirection, RideSignal, Hub, MatchBreakdown
│       ├── hubs.ts                  # campus ↔ T3 / NDLS / Loharu / Jaipur + resolveHub()
│       ├── campus.ts                # Pilani / Goa / Hyderabad · domain → campus · names
│       ├── schemas/ride.ts          # Zod: intent, listing, seat lock, AI response
│       └── lib/
│           ├── timeWindow.ts        # window overlap + departure gap maths
│           ├── fare.ts              # splitFare(), ₹ formatting, WhatsApp deep link
│           └── match.ts             # weighted match score + ranking
│
├── apps/web/
│   ├── package.json
│   ├── next.config.mjs              # transpilePackages, serverExternalPackages, static headers
│   ├── middleware.ts                # CSP + security headers + API rate limit + session gate
│   ├── storage.rules                # Firebase Storage: uid-scoped, 5 MB, 4 MIME types
│   ├── firestore.rules              # rides / seat locks / chat, campus-only
│   ├── tailwind.config.ts           # tokens imported from the shared package
│   ├── tsconfig.json                # path alias @/* and @bits/shared
│   ├── app/
│   │   ├── layout.tsx               # <AuthProvider> (glass canvas mounts per page)
│   │   ├── globals.css              # glass layers + @supports guard
│   │   ├── page.tsx                 # landing: 3D pane field + scroll reveals
│   │   ├── login/
│   │   │   ├── page.tsx             # Suspense shell (useSearchParams)
│   │   │   └── LoginClient.tsx      # Google sign-in, domain errors, demo bypass
│   │   ├── app/page.tsx             # the app surface (hero, AI dock, panels)
│   │   ├── admin/page.tsx           # operations dashboard (role-gated)
│   │   ├── api/auth/session/route.ts # ID token → HttpOnly cookie (Admin SDK)
│   │   ├── api/health/route.ts      # liveness + live rate-limit budget
│   │   ├── not-found.tsx            # 404
│   │   ├── error.tsx                # 500 boundary with reset()
│   │   └── global-error.tsx         # fatal boundary (own <html>)
│   ├── components/
│   │   ├── AmbientBackdrop.tsx      # hosts the single WebGL canvas (-z-10)
│   │   ├── auth/
│   │   │   ├── AuthProvider.tsx     # Firebase user + session mode + sign in/out
│   │   │   ├── AuthGate.tsx         # client gate, role check, 403 panel
│   │   │   └── MagneticGoogleButton.tsx  # magnetic CTA, sweep, spinner morph
│   │   ├── ui/GlassToast.tsx        # right-edge glass toast + countdown bar
│   │   ├── landing/TiltCard.tsx     # pointer-driven 3D tilt
│   │   ├── glass/
│   │   │   ├── GlassCanvas.tsx      # one WebGL pass: environment + all panels
│   │   │   └── RefractiveGlassCard.tsx  # registers a rect, draws no background
│   │   ├── nav/
│   │   │   ├── navItems.tsx         # the 4 tabs + inline icons
│   │   │   └── LiquidGlassBottomBar.tsx
│   │   └── panels/Panels.tsx        # Explore / AI Drop (+ upload) / My Rides / Profile
│   └── lib/
│       ├── auth/
│       │   ├── constants.ts         # cookie names, protected prefixes (edge-safe)
│       │   └── domain.ts            # multi-campus email rule, exact match
│       ├── firebase/
│       │   ├── client.ts            # lazy browser SDK init, isFirebaseConfigured
│       │   ├── admin.ts             # server-only Admin SDK + session cookie minting
│       │   └── storage.ts           # ticket validation + resumable upload
│       ├── glass/
│       │   ├── optics.ts            # environment() + the whole refraction shader
│       │   └── surfaces.ts          # panel registry (element + radius, max 12)
│       ├── rate-limit.ts            # fixed-window limiter + headers + keying
│       ├── build.ts                 # visible build stamp
│       └── format.ts                # IST time + vehicle labels
│
└── apps/mobile/
    ├── package.json
    ├── app.json                     # expo-router, dark, #1C1D20
    ├── babel.config.js              # nativewind + reanimated plugin (last)
    ├── metro.config.js              # monorepo watchFolders + nativewind
    ├── tailwind.config.js
    ├── global.css
    ├── app/
    │   ├── _layout.tsx              # gesture root + safe area + Stack
    │   └── (tabs)/
    │       ├── _layout.tsx          # Tabs with the custom glass tabBar
    │       ├── index.tsx            # Explore
    │       ├── ai-drop.tsx          # AI Drop
    │       ├── my-rides.tsx         # My Rides
    │       └── profile.tsx          # Profile
    ├── components/
    │   ├── AmbientOrbs.tsx
    │   ├── ScreenShell.tsx
    │   ├── glass/
    │   │   ├── refractionSkSL.ts    # SkSL program (portable, no dFdx)
    │   │   └── RefractiveGlass.tsx  # <Canvas><Fill><Shader/></Fill></Canvas>
    │   └── nav/LiquidGlassBottomBar.tsx
    └── lib/useDeviceTilt.ts         # gyroscope → shared values → uniforms
```

## 2. What each step adds

| Step | Scope | State |
|---|---|---|
| 1 | Monorepo, tokens, Zod schemas, matching + fare engines | **done** |
| 2 | Refractive glass engine, floating pill nav, gliding lens | **done** |
| 2b | 3D motion landing page (`/`), app moved to `/app` | **done** |
| 2c | Google sign-in, session cookie, CSP + rate limits, 404/500, admin, Firebase storage | **done** |
| 2d | Ink + azure theme, single-pass WebGL refraction (no CSS blur), animated sign-in | **done** |
| 3 | `/api/parse-ride` (Gemini structured output), confirmation chips | next |
| 4 | Supabase Realtime seat locks, trip room, BITS OAuth | next |
| 5 | Polish | ongoing |

## 3. Data flow

```
"need a cab to delhi t3 sunday 5pm, one trolley"
        │
        ▼  POST /api/parse-ride   (Step 3 — Gemini, JSON Schema from rideIntentSchema)
   RideIntent  ──────────►  editable chips  ──────────►  publish
        │                                                   │
        │                                                   ▼
        │                                            rides table (Supabase)
        ▼                                                   │
  rankRides(intent, listings)  ◄── Realtime ────────────────┘
        │
        ▼
  MatchBreakdown { score, route, time, seats, luggage, badge, warnings }
```

## 4. Why the shared package ships TypeScript source

`packages/shared` has no build step: `main` points at `src/index.ts`. Next compiles it through `transpilePackages`, Metro transforms it through the monorepo `watchFolders`. One source, no stale `dist/`, no dual-package hazard. If a downstream tool ever needs JavaScript, add `tsup` rather than hand-rolling a `tsc` build.

## 5. Matching weights (tune these, not the UI)

| Signal | Weight | Why |
|---|---|---|
| Route | 0.45 | Destination is weighted 0.55 inside this: the right terminal beats the right pickup point |
| Time-window overlap | 0.30 | Overlap of the *shorter* window, not distance between centres |
| Free seats | 0.15 | Below the requested seats the score halves, so a 1-seat gap still shows |
| Luggage fit | 0.10 | Stops four trolleys going into one sedan boot |

`MATCH_FLOOR = 0.42` hides weak matches entirely. All four weights live in `packages/shared/src/lib/match.ts`; the UI only renders `match.badge` and `match.warnings`.

## 6. Security notes

- The Gemini key is server-only (`GEMINI_API_KEY`), never `NEXT_PUBLIC_*`.
- Ticket images are parsed and discarded; Supabase Storage is only used as a short-lived staging bucket.
- Google OAuth is restricted to the campus domain; `NEXT_PUBLIC_DEV_AUTH_BYPASS` exists for local work and must be off in any deployed build.
