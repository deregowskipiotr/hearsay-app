# Hearsay

Hearsay is a two-player web game built for 1-on-1 English lessons. Both players open Hearsay on a desktop monitor while speaking over a call. Each edition shares one headline and scene image, while giving each player a private secret and goal. Neither player can finish alone: they talk, ask questions, and negotiate before revealing both secrets and the punchline. A session runs five scenarios.

## Setup

Prerequisites: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in two browser tabs to test locally with the default `local` backend.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check project references (`tsc -b`) and build production assets |
| `npm run preview` | Serve the production `dist/` bundle locally |
| `npm run lint` | Run ESLint across the repository |
| `npm test` | Run all Vitest unit and integration tests once (`vitest run`) |

## Environment Variables

Copy `.env.example` to `.env.local` to configure the backend:

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_ROOM_BACKEND` | `local` | `'local'` (`localStorage` + `BroadcastChannel` for same-machine tabs) or `'supabase'` (Supabase Realtime + Postgres RPCs). |
| `VITE_SUPABASE_URL` | — | Required when `VITE_ROOM_BACKEND=supabase`. Your Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | — | Required when `VITE_ROOM_BACKEND=supabase`. Your Supabase anon/publishable key. |

See [`docs/supabase.md`](docs/supabase.md) for migration steps (`supabase/migrations/0001_rooms.sql`), SQL smoke tests (`supabase/tests/smoke.sql`), and the security model.

## Architecture Overview

- **`src/domain/`**: Pure, framework-free game logic (`types.ts`, `roomMachine.ts`, `roles.ts`, `timer.ts`, `codes.ts`). All transitions take an explicit `now` timestamp, increment `rev`, refresh the 12-hour `expiresAt` TTL, and treat guard failures as idempotent no-ops.
- **`src/api/`**: `RoomApi` adapter contract (`roomApi.ts`) with two interchangeable implementations:
  - `localRoomApi.ts`: persists rooms under `hearsay:room:<code>`, serializes read-modify-write via Web Locks when available, synchronizes tabs via `BroadcastChannel`, and tracks presence via 2s heartbeats (6s offline timeout).
  - `supabaseRoomApi.ts`: calls `SECURITY DEFINER` Postgres RPCs, subscribes to `postgres_changes` + `presence` on `room:<code>`, and refetches on every `(re)SUBSCRIBED` event.
- **`src/state/`**: Zustand store (`roomStore.ts`) and derived pure selectors (`selectors.ts`). Only action results and realtime updates write `room`, ignoring stale `rev` values. Each browser persists its slot under `hearsay:slot:<code>` so reloads reclaim it.
- **`src/hooks/`**: Aligned second-boundary countdown (`useCountdown.ts`, keeping ticking state out of Zustand), 5-second partner disconnect auto-pause/auto-resume (`useDisconnectGuard.ts`), and phase/edition heading focus management (`useFocusOnPhaseChange.ts`).
- **`src/screens/` & `src/components/`**: Night Edition dark-plum editorial UI styled with Tailwind v4 CSS-first `@theme` tokens (`src/styles/index.css`), local `@fontsource` fonts, `radix-ui` (`DropdownMenu`, `AlertDialog`), `lucide-react`, and `motion/react` (`MotionConfig reducedMotion="user"`).
- **`src/copy.ts`**: Single source of truth for all English UI text.

## How to Add Scenarios

1. Add a new `Scenario` entry to `SCENARIOS` in `src/content/scenarios.ts`:
   - `id`: unique `kebab-case` identifier.
   - `headline`: at most 10 words, shared by both players.
   - `roles.a` and `roles.b`: distinct `secret` (at most 35 words) and `goal` (at most 15 words), with `secret + goal` at most 50 words per role.
   - `punchline`: at most 25 words.
   - `durationSeconds`: between `480` and `720` (default `600`).
   - `image`: `{ src: '/images/scenarios/<id>.jpg', alt: '...', brief: '...' }`.
   - Keep text in natural B1–B2 English, free of Polish diacritics and forbidden color words (`white`, `black`, `#fff`, `#000`).
2. Place the matching artwork file at `public/images/scenarios/<id>.jpg` (until present, `ScenarioImage` displays the `alt` fallback panel cleanly).
3. Run `npm test` — `src/content/scenarios.test.ts` automatically validates every constraint on all scenarios.

## Deployment

Direct links to `/room/:code` require SPA fallback rewrites to `/index.html`:

- **Netlify / Cloudflare Pages**: configured via `public/_redirects` (`/* /index.html 200`).
- **Vercel**: configured via `vercel.json` (`/(.*) -> /index.html`).

Set `VITE_ROOM_BACKEND=supabase`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in your hosting provider's build environment variables before deploying.
