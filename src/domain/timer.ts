import type { RoomState } from '@/domain/types';

function assertNever(value: never): never {
  throw new Error(`Unexpected timer status: ${String(value)}`);
}

export function remainingMs(room: RoomState, serverNowMs: number): number | null {
  switch (room.timerStatus) {
    case 'running': {
      if (room.endsAt === null) {
        return null;
      }
      const endsAtMs = Date.parse(room.endsAt);
      if (Number.isNaN(endsAtMs)) {
        return 0;
      }
      return Math.max(0, endsAtMs - serverNowMs);
    }
    case 'paused': {
      if (room.pausedRemainingMs === null) {
        return null;
      }
      return Math.max(0, room.pausedRemainingMs);
    }
    case 'idle':
      return null;
    default:
      return assertNever(room.timerStatus);
  }
}

export function formatClock(ms: number): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSeconds = Math.ceil(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
