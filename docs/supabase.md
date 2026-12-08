# Supabase Backend Guide

Hearsay uses a single Postgres table (`public.rooms`), `SECURITY DEFINER` RPC functions for atomic state transitions, and Supabase Realtime (`postgres_changes` + `presence`) to synchronize two players.

## 1. Environment Variables

Create `.env.local` in the repository root (git-ignored):

```env
VITE_ROOM_BACKEND=supabase
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-or-publishable-key>
```

Switch back to the local `localStorage` + `BroadcastChannel` backend at any time by setting `VITE_ROOM_BACKEND=local` (or omitting `VITE_ROOM_BACKEND`).

## 2. Applying the Migration

### Option A: Supabase Dashboard SQL Editor
1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the contents of [`supabase/migrations/0001_rooms.sql`](../supabase/migrations/0001_rooms.sql) and run it.
3. Confirm `public.rooms` appears under **Database → Tables** with RLS enabled and Realtime enabled.

### Option B: Supabase CLI
```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

## 3. Running the SQL Smoke Script

Open [`supabase/tests/smoke.sql`](../supabase/tests/smoke.sql) in the SQL Editor (or run it via `psql`) and verify each query matches the expected result in comments, including the commented error cases (`ROOM_FULL`, `NOT_FOUND`, `INVALID_ACTION`, `EXPIRED`, and duplicate code `23505`).

## 4. Security Model

- **No accounts, no PII, no sensitive data**: `public.rooms` stores only room codes, scenario IDs (which refer to static client-side text), booleans for joined/ready flags, and timer timestamps.
- **Short-lived unguessable codes**: Rooms are addressed by random `WORD-NN` codes and automatically expire after 12 hours of inactivity. `create_room` lazily deletes expired rows on creation (no cron job required).
- **RLS + RPC-only writes**:
  - Row Level Security is enabled on `public.rooms`.
  - `anon` and `authenticated` roles have `SELECT` access only (required by `getRoom` and Realtime `postgres_changes`).
  - Direct `INSERT`, `UPDATE`, and `DELETE` are revoked and have no RLS policies.
  - Every mutation executes through a `SECURITY DEFINER` function with `SET search_path = public`, row-level locking (`SELECT ... FOR UPDATE`), explicit parameter validation/clamping, and atomic `rev` increments.
- **Known limitation (unauthenticated slots)**: Because there is no authentication, slots (`a` and `b`) are stored in each browser's `localStorage` (`hearsay:slot:<code>`) rather than tied to cryptographic user identities. Anyone who knows an active room code can read the row or invoke room RPCs (e.g., passing `p_slot = 'a'` or `'b'`). This is an intentional trade-off for a zero-friction 1-on-1 lesson tool where both players already have equal controls (no host or tutor role).

## 5. Parity Checklist: SQL (`0001_rooms.sql`) vs `src/domain/roomMachine.ts`

| Action | Guard | Effect | `roomMachine.ts` | `0001_rooms.sql` | Notes |
| --- | --- | --- | --- | --- | --- |
| `create` | Distinct scenario IDs | `phase='lobby'`, `rev=1`, `joinedA=true`, `joinedB=false`, flags `false`, `timerStatus='idle'`, `editionIndex=0`, `expiresAt=now+12h` | `createRoomState` | `create_room(p_code, p_scenario_ids)` | SQL additionally deletes expired rows first, enforces exactly 5 distinct IDs, and raises `23505` on active code collision (retried by client). |
| `join` | `phase==='lobby' && !joinedB` | `joinedB=true`, `phase='intro'`, `rev+1`, `expiresAt=now+12h`; else `ROOM_FULL` (or `NOT_FOUND`/`EXPIRED`) | `joinRoomState` | `join_room(p_code)` | Row locked with `FOR UPDATE` so concurrent joins cannot both succeed. |
| `ready(slot)` | `phase==='intro'` or reading (`phase==='scenario' && timerStatus==='idle'`) | Repeating same slot is a no-op (`rev` unchanged). Single ready sets `ready<slot>=true`. Both ready from `intro` → `scenario` edition 0 `idle`, flags reset. Both ready from reading → `running`, `endsAt=now+durationMs`, flags reset. | `applyAction({ type: 'ready' })` | `set_ready(p_code, p_slot, p_duration_ms)` | SQL defensively clamps `p_duration_ms` to `60000..1800000` (all app scenarios are `480000..720000`). |
| `pause(reason)` | `phase==='scenario' && timerStatus==='running'` | `timerStatus='paused'`, `pausedRemainingMs=max(0, endsAt-now)`, `endsAt=null`, `pauseReason=reason`, `rev+1`, `expiresAt=now+12h` | `applyAction({ type: 'pause' })` | `pause_room(p_code, p_reason)` | Pause at/after `endsAt` clamps `pausedRemainingMs` to `0`. |
| `resume` | `phase==='scenario' && timerStatus==='paused'` | `timerStatus='running'`, `endsAt=now+pausedRemainingMs`, clears `pausedRemainingMs` and `pauseReason`, `rev+1`, `expiresAt=now+12h` | `applyAction({ type: 'resume' })` | `resume_room(p_code)` | Identical math in TS and SQL. |
| `addTime(s)` | `phase==='scenario' && (running \|\| paused)` | Clamps `s` to `1..600`; extends `max(now, endsAt)` when running or `pausedRemainingMs` when paused, `rev+1`, `expiresAt=now+12h` | `applyAction({ type: 'addTime' })` | `add_time(p_code, p_seconds)` | Identical clamp (`1..600`) and past-zero extension. |
| `reveal` | `phase==='scenario' && timerStatus!=='idle'` | `phase='reveal'`, timer reset to `idle`, timer fields cleared, flags reset, `rev+1`, `expiresAt=now+12h` | `applyAction({ type: 'reveal' })` | `reveal_room(p_code)` | No-op during reading (`idle`) or outside `scenario`. |
| `next` | `phase==='reveal' \|\| phase==='scenario'` | If `editionIndex+1 < scenarioIds.length`: `phase='scenario'`, `editionIndex+1`, timer `idle`, flags reset; else `phase='closing'`. `rev+1`, `expiresAt=now+12h`. | `applyAction({ type: 'next' })` | `next_edition(p_code)` | Supports both normal advance from `reveal` and skip from `scenario`. |
| Guard failure | Any invalid phase/state | Returns current row/state unchanged; `rev` and `expiresAt` do not change | Returns same object reference | `return v_room;` without `UPDATE` | Double clicks and concurrent calls are harmlessly idempotent. |

## 6. Two-Tab & Disconnect Verification on Supabase

1. Follow [`docs/manual-test.md`](./manual-test.md) with `VITE_ROOM_BACKEND=supabase`.
2. Start a scenario timer so both tabs are counting down.
3. In **Tab B**, open Chrome DevTools → **Network** → set throttling to **Offline** for 10 seconds.
   - Verify **Tab A** detects partner offline via Supabase Presence, then auto-pauses with `Paused — waiting for partner to reconnect` after the 5-second grace period.
4. Restore **Tab B** to **No throttling**.
   - Verify **Tab B** reconnects (`SUBSCRIBED`), refetches the latest room row, re-tracks presence, and **Tab A** (or **Tab B**) automatically resumes the timer.
