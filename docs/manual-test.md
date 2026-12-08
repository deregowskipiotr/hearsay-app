# Manual QA & Two-Tab Test Plan

This document tracks the end-to-end verification checklist for Hearsay on both the `local` backend (`localStorage` + `BroadcastChannel`) and `supabase` backend.

## Prerequisites

1. Run `npm run dev` (or `npm run build && npm run preview`).
2. Open two browser tabs side by side at `http://localhost:5173` (or `http://localhost:4173` for preview).

## QA Matrix & Results

| # | Scenario | Automated / Code Verification | Live Browser Verification | Notes |
| --- | --- | --- | --- | --- |
| 1 | **Full 5-edition session in two tabs** (landing → lobby → intro → 5 × reading/playing/reveal → closing → leave) | **Pass** (`roomMachine.test.ts`, `roomStore.test.ts`) | _Pending user check in browser_ | Verified two simulated tabs syncing all transitions and role swaps across editions. |
| 2 | **Both players pressing Ready at the exact same instant** | **Pass** (`roomStore.test.ts` `Promise.all` race test; `roomMachine.test.ts` order-independence test) | _Pending user check in browser_ | Hardened `localRoomApi` with Web Locks API (`navigator.locks.request`) to serialize cross-tab read-modify-write; Supabase uses `SELECT ... FOR UPDATE`. |
| 3 | **Double-clicking every button** (`Start a room`, `Join`, `Got it`, `I’m ready`, `Reveal`, `Next scenario`, `Skip scenario`, `Start a new room`) | **Pass** (idempotent machine + local `busy`/`advancing`/`transitioning` UI guards) | _Pending user check in browser_ | **Defect fixed in Task 7**: added `advancing`/`transitioning` guards in `RevealScreen` and `ScenarioScreen` so rapid double-clicks on `"Next scenario"` during the 180 ms exit fade cannot skip the next edition. |
| 4 | **Reload mid-reading, mid-playing, and during reveal** | **Pass** (`roomStore.test.ts` slot reclamation via `hearsay:slot:<code>`) | _Pending user check in browser_ | `rejoin(code)` restores slot, syncs clock offset, and re-subscribes without `ROOM_FULL`. |
| 5 | **Closing one tab for 10 seconds while timer runs** | **Pass** (`roomStore.test.ts` 6s heartbeat timeout + `useDisconnectGuard.test.ts` 5s grace period & auto-resume) | _Pending user check in browser_ | **Defect fixed in Task 7**: `useDisconnectGuard` now reschedules if `setTimeout` wakes 1–2 ms early before the 5 s threshold. |
| 6 | **Third client trying to join** (both via Landing form and direct `/room/:code` link) | **Pass** (`roomMachine.test.ts`, `roomStore.test.ts`) | _Pending user check in browser_ | Form shows inline `ROOM_FULL` error; direct URL renders `RoomClosedScreen` (`This room is full`). |
| 7 | **Expired room** (join, direct URL reload, and mid-session expiry during action dispatch) | **Pass** (`roomMachine.test.ts`, `roomStore.test.ts`, `supabaseRoomApi.test.ts`) | _Pending user check in browser_ | **Defect fixed in Task 7**: mid-session `EXPIRED` on `dispatch` now tears down the channel and clears `room` so `RoomClosedScreen` appears immediately; navigating Back to `/` clears stale errors. |
| 8 | **Broken image** (missing `/images/scenarios/<id>.jpg`) | **Pass** (`ScenarioImage` fallback + `onSettled` unlock) | _Pending user check in browser_ | Displays `ImageOff` icon + `alt` text inside the fixed `4:3` frame (`width=1200 height=900`, zero CLS) and unlocks `"I’m ready"`. |
| 9 | **Window sizes `1280×720`, `1366×768`, `1920×1080`, `2560×1440` & `125%` zoom** | **Code layout audit passed** | _Pending user check in browser_ | **Defect fixed in Task 7**: removed `lg:overflow-hidden` from `AppShell` so 125% zoom on `1280×720` (`1024×576` CSS px) never clips the bottom timer/ready bar; bounded `ScenarioImage` with `lg:max-h-[calc(100dvh-9rem)]` for scroll-free 100% desktop viewports. |
| 10 | **Keyboard-only play** (Tab, Enter, Space, Arrow keys in `ControlsMenu`, Escape in `RevealConfirm`, focus move to `h1` on phase change) | **Code audit passed** (`useFocusOnPhaseChange`, Radix focus trap & `onCloseAutoFocus` restore) | _Pending user check in browser_ | `RevealConfirm` focuses `"Keep playing"` on open and restores focus to `"Controls"` on close. |

## Step-by-Step Browser Walkthrough

1. **Create & Join**: In Tab A click **Start a room**, copy the link, open it in Tab B (or type the code lowercase with a space on `/` in Tab B and click **Join**). Confirm both tabs land on **Before the first edition** (`intro`) and show **Partner online**.
2. **Reload & Simultaneous Ready**: Reload Tab A (`F5`) — confirm it stays in `intro` as Slot A. Press **Got it** in both tabs simultaneously — confirm Edition 1 opens cleanly in reading state.
3. **Broken Image & Reading**: Confirm the fallback scene description renders with no layout shift and **I’m ready** unlocks. Press **I’m ready** in both tabs — confirm the button morphs into the `10:00` countdown and nothing else animates while playing.
4. **Controls & Double-Click Safety**: Open **Controls** with the keyboard (`Tab`, `Enter`, Arrow keys), test **Pause**, **+2 minutes**, **Resume**, and **Reveal now** (confirm `"Keep playing"` receives focus, press `Escape`, confirm focus returns to **Controls**).
5. **Disconnect Auto-Pause**: While the timer runs, close Tab B for 10+ seconds (or throttle Tab B offline in DevTools on Supabase). Confirm Tab A shows **Partner offline**, pauses with **Paused — partner offline** after ~5s, and resumes automatically when Tab B returns.
6. **Third Client & Expired Room**: Open `/room/<CODE>` in an incognito window (no saved slot) — confirm **This room is full** appears. Expire the room in storage (`expiresAt` in the past) and reload — confirm **This room has expired** appears; click browser Back to `/` and confirm no stale error remains.
7. **Reveal Split & Closing**: Trigger reveal, double-click **Next scenario** (confirm it advances only 1 edition), finish Edition 5, verify **That’s a wrap** lists all 5 headlines with no scores/stats, and click **Leave room**.
8. **Viewports & Zoom**: Resize to `1280×720`, `1366×768`, `1920×1080`, `2560×1440` (100% zoom — verify zero vertical scroll on `ScenarioScreen`), then test `125%` zoom on `1280×720` (verify all controls remain reachable and readable).
