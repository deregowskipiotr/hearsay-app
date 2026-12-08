import { useEffect, useRef } from 'react';

import type { PauseReason, Phase, TimerStatus } from '@/domain/types';
import { useRoomStore } from '@/state/roomStore';

export const DISCONNECT_GRACE_MS = 5_000;

export interface DisconnectGuardInput {
  phase: Phase;
  timerStatus: TimerStatus;
  pauseReason: PauseReason | null;
  partnerOnline: boolean;
  partnerOfflineSinceMs: number | null;
  nowMs: number;
}

export type DisconnectDecision =
  | { type: 'none' }
  | { type: 'wait'; delayMs: number }
  | { type: 'pause'; reason: 'disconnect' }
  | { type: 'resume' };

function assertNever(value: never): never {
  throw new Error(`Unexpected disconnect decision: ${String(value)}`);
}

export function evaluateDisconnectGuard(
  input: DisconnectGuardInput,
): DisconnectDecision {
  if (input.phase !== 'scenario') {
    return { type: 'none' };
  }

  if (
    input.partnerOnline &&
    input.timerStatus === 'paused' &&
    input.pauseReason === 'disconnect'
  ) {
    return { type: 'resume' };
  }

  if (!input.partnerOnline && input.timerStatus === 'running') {
    if (input.partnerOfflineSinceMs === null) {
      return { type: 'wait', delayMs: DISCONNECT_GRACE_MS };
    }
    const offlineForMs = Math.max(0, input.nowMs - input.partnerOfflineSinceMs);
    if (offlineForMs >= DISCONNECT_GRACE_MS) {
      return { type: 'pause', reason: 'disconnect' };
    }
    return { type: 'wait', delayMs: DISCONNECT_GRACE_MS - offlineForMs };
  }

  return { type: 'none' };
}

export function useDisconnectGuard(): void {
  const roomCode = useRoomStore((state) => state.room?.code ?? null);
  const phase = useRoomStore((state) => state.room?.phase ?? null);
  const timerStatus = useRoomStore((state) => state.room?.timerStatus ?? null);
  const pauseReason = useRoomStore((state) => state.room?.pauseReason ?? null);
  const partnerOnline = useRoomStore((state) => state.partnerOnline);
  const pause = useRoomStore((state) => state.pause);
  const resume = useRoomStore((state) => state.resume);

  const offlineSinceRef = useRef<number | null>(null);

  useEffect(() => {
    if (roomCode === null || phase === null || timerStatus === null) {
      offlineSinceRef.current = null;
      return;
    }

    if (partnerOnline) {
      offlineSinceRef.current = null;
    } else if (offlineSinceRef.current === null) {
      offlineSinceRef.current = Date.now();
    }

    const decision = evaluateDisconnectGuard({
      phase,
      timerStatus,
      pauseReason,
      partnerOnline,
      partnerOfflineSinceMs: offlineSinceRef.current,
      nowMs: Date.now(),
    });

    switch (decision.type) {
      case 'none':
        return;

      case 'resume':
        void resume();
        return;

      case 'pause':
        void pause(decision.reason);
        return;

      case 'wait': {
        let cancelled = false;
        let timeoutId: ReturnType<typeof setTimeout> | null = null;

        const schedulePauseCheck = (delayMs: number): void => {
          timeoutId = setTimeout(() => {
            if (cancelled) {
              return;
            }
            const latest = useRoomStore.getState();
            if (latest.room === null) {
              return;
            }
            const latestDecision = evaluateDisconnectGuard({
              phase: latest.room.phase,
              timerStatus: latest.room.timerStatus,
              pauseReason: latest.room.pauseReason,
              partnerOnline: latest.partnerOnline,
              partnerOfflineSinceMs: offlineSinceRef.current,
              nowMs: Date.now(),
            });
            if (latestDecision.type === 'pause') {
              void latest.pause(latestDecision.reason);
            } else if (latestDecision.type === 'wait') {
              schedulePauseCheck(Math.max(10, latestDecision.delayMs));
            }
          }, delayMs);
        };

        schedulePauseCheck(decision.delayMs);

        return () => {
          cancelled = true;
          if (timeoutId !== null) {
            clearTimeout(timeoutId);
          }
        };
      }

      default:
        return assertNever(decision);
    }
  }, [roomCode, phase, timerStatus, pauseReason, partnerOnline, pause, resume]);
}
