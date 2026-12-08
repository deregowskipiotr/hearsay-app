import { useCallback, useSyncExternalStore } from 'react';

import { remainingMs as computeRemainingMs } from '@/domain/timer';
import type { RoomState } from '@/domain/types';
import { useRoomStore } from '@/state/roomStore';

export const FINAL_MINUTE_MS = 60_000;

export interface CountdownState {
  remainingMs: number | null;
  ended: boolean;
  finalMinute: boolean;
}

export function computeCountdown(
  room: RoomState | null,
  clockOffsetMs: number,
  clientNowMs: number,
): CountdownState {
  if (room === null) {
    return {
      remainingMs: null,
      ended: false,
      finalMinute: false,
    };
  }

  const serverNowMs = clientNowMs + clockOffsetMs;
  const remaining = computeRemainingMs(room, serverNowMs);
  if (remaining === null) {
    return {
      remainingMs: null,
      ended: false,
      finalMinute: false,
    };
  }

  return {
    remainingMs: remaining,
    ended: remaining === 0,
    finalMinute: remaining <= FINAL_MINUTE_MS,
  };
}

export function msUntilNextSecondBoundary(remainingMs: number): number {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return 0;
  }
  const remainder = remainingMs % 1000;
  return remainder === 0 ? 1000 : remainder;
}

let latestClientNowMs = Date.now();

function getClientNowSnapshot(): number {
  return latestClientNowMs;
}

function getServerNowSnapshot(): number {
  return 0;
}

export function useCountdown(): CountdownState {
  const room = useRoomStore((state) => state.room);
  const clockOffsetMs = useRoomStore((state) => state.clockOffsetMs);
  const timerStatus = room?.timerStatus ?? null;
  const endsAt = room?.endsAt ?? null;

  const subscribe = useCallback(
    (onStoreChange: () => void): (() => void) => {
      if (timerStatus !== 'running' || endsAt === null) {
        return () => {};
      }

      const endsAtMs = Date.parse(endsAt);
      if (Number.isNaN(endsAtMs)) {
        return () => {};
      }

      let cancelled = false;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const scheduleNext = (clientNow: number): void => {
        if (cancelled) {
          return;
        }
        const remaining = Math.max(0, endsAtMs - (clientNow + clockOffsetMs));
        if (remaining <= 0) {
          return;
        }
        const delay = msUntilNextSecondBoundary(remaining) + 10;
        timeoutId = setTimeout(() => {
          if (cancelled) {
            return;
          }
          const tickNow = Date.now();
          latestClientNowMs = tickNow;
          onStoreChange();
          scheduleNext(tickNow);
        }, delay);
      };

      const initialNow = Date.now();
      if (initialNow !== latestClientNowMs) {
        latestClientNowMs = initialNow;
        onStoreChange();
      }
      scheduleNext(initialNow);

      return () => {
        cancelled = true;
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
      };
    },
    [timerStatus, endsAt, clockOffsetMs],
  );

  const clientNowMs = useSyncExternalStore(
    subscribe,
    getClientNowSnapshot,
    getServerNowSnapshot,
  );

  return computeCountdown(room, clockOffsetMs, clientNowMs);
}
