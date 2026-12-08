import type { AppErrorCode, RoomAction, RoomState } from '@/domain/types';

export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
const MIN_ADD_TIME_SECONDS = 1;
const MAX_ADD_TIME_SECONDS = 600;

export class RoomError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'RoomError';
    this.code = code;
  }
}

function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

function computeExpiresAt(now: number): string {
  return new Date(now + ROOM_TTL_MS).toISOString();
}

function isRoomExpired(room: RoomState, now: number): boolean {
  const expiresAtMs = Date.parse(room.expiresAt);
  return Number.isNaN(expiresAtMs) || now >= expiresAtMs;
}

function isReading(room: RoomState): boolean {
  return room.phase === 'scenario' && room.timerStatus === 'idle';
}

export function createRoomState(
  code: string,
  scenarioIds: readonly string[],
  now: number,
): RoomState {
  return {
    code,
    rev: 1,
    phase: 'lobby',
    editionIndex: 0,
    scenarioIds: [...scenarioIds],
    joinedA: true,
    joinedB: false,
    readyA: false,
    readyB: false,
    timerStatus: 'idle',
    endsAt: null,
    pausedRemainingMs: null,
    pauseReason: null,
    expiresAt: computeExpiresAt(now),
  };
}

export function joinRoomState(room: RoomState, now: number): RoomState {
  if (isRoomExpired(room, now)) {
    throw new RoomError('EXPIRED', 'Room has expired.');
  }

  if (room.phase !== 'lobby' || room.joinedB) {
    throw new RoomError('ROOM_FULL', 'Room is full.');
  }

  return {
    ...room,
    rev: room.rev + 1,
    joinedB: true,
    phase: 'intro',
    expiresAt: computeExpiresAt(now),
  };
}

export function applyAction(
  room: RoomState,
  action: RoomAction,
  now: number,
): RoomState {
  if (isRoomExpired(room, now)) {
    throw new RoomError('EXPIRED', 'Room has expired.');
  }

  switch (action.type) {
    case 'ready': {
      const reading = isReading(room);
      if (room.phase !== 'intro' && !reading) {
        return room;
      }

      const alreadyReady = action.slot === 'a' ? room.readyA : room.readyB;
      if (alreadyReady) {
        return room;
      }

      const nextReadyA = action.slot === 'a' ? true : room.readyA;
      const nextReadyB = action.slot === 'b' ? true : room.readyB;

      if (nextReadyA && nextReadyB) {
        if (room.phase === 'intro') {
          return {
            ...room,
            rev: room.rev + 1,
            phase: 'scenario',
            editionIndex: 0,
            timerStatus: 'idle',
            endsAt: null,
            pausedRemainingMs: null,
            pauseReason: null,
            readyA: false,
            readyB: false,
            expiresAt: computeExpiresAt(now),
          };
        }

        const safeDurationMs = Math.max(0, action.durationMs);
        return {
          ...room,
          rev: room.rev + 1,
          timerStatus: 'running',
          endsAt: new Date(now + safeDurationMs).toISOString(),
          pausedRemainingMs: null,
          pauseReason: null,
          readyA: false,
          readyB: false,
          expiresAt: computeExpiresAt(now),
        };
      }

      return {
        ...room,
        rev: room.rev + 1,
        readyA: nextReadyA,
        readyB: nextReadyB,
        expiresAt: computeExpiresAt(now),
      };
    }

    case 'pause': {
      if (
        room.phase !== 'scenario' ||
        room.timerStatus !== 'running' ||
        room.endsAt === null
      ) {
        return room;
      }

      const endsAtMs = Date.parse(room.endsAt);
      const remaining = Number.isNaN(endsAtMs) ? 0 : Math.max(0, endsAtMs - now);

      return {
        ...room,
        rev: room.rev + 1,
        timerStatus: 'paused',
        pausedRemainingMs: remaining,
        endsAt: null,
        pauseReason: action.reason,
        expiresAt: computeExpiresAt(now),
      };
    }

    case 'resume': {
      if (
        room.phase !== 'scenario' ||
        room.timerStatus !== 'paused' ||
        room.pausedRemainingMs === null
      ) {
        return room;
      }

      const remaining = Math.max(0, room.pausedRemainingMs);

      return {
        ...room,
        rev: room.rev + 1,
        timerStatus: 'running',
        endsAt: new Date(now + remaining).toISOString(),
        pausedRemainingMs: null,
        pauseReason: null,
        expiresAt: computeExpiresAt(now),
      };
    }

    case 'addTime': {
      if (
        room.phase !== 'scenario' ||
        (room.timerStatus !== 'running' && room.timerStatus !== 'paused') ||
        !Number.isFinite(action.seconds)
      ) {
        return room;
      }

      const clampedSeconds = Math.min(
        MAX_ADD_TIME_SECONDS,
        Math.max(MIN_ADD_TIME_SECONDS, action.seconds),
      );
      const deltaMs = clampedSeconds * 1000;

      if (room.timerStatus === 'running') {
        if (room.endsAt === null) {
          return room;
        }
        const endsAtMs = Date.parse(room.endsAt);
        const baseMs = Number.isNaN(endsAtMs) ? now : Math.max(now, endsAtMs);
        return {
          ...room,
          rev: room.rev + 1,
          endsAt: new Date(baseMs + deltaMs).toISOString(),
          expiresAt: computeExpiresAt(now),
        };
      }

      if (room.pausedRemainingMs === null) {
        return room;
      }

      return {
        ...room,
        rev: room.rev + 1,
        pausedRemainingMs: Math.max(0, room.pausedRemainingMs) + deltaMs,
        expiresAt: computeExpiresAt(now),
      };
    }

    case 'reveal': {
      if (room.phase !== 'scenario' || isReading(room)) {
        return room;
      }

      return {
        ...room,
        rev: room.rev + 1,
        phase: 'reveal',
        timerStatus: 'idle',
        endsAt: null,
        pausedRemainingMs: null,
        pauseReason: null,
        readyA: false,
        readyB: false,
        expiresAt: computeExpiresAt(now),
      };
    }

    case 'next': {
      if (room.phase !== 'reveal' && room.phase !== 'scenario') {
        return room;
      }

      const nextIndex = room.editionIndex + 1;
      if (nextIndex < room.scenarioIds.length) {
        return {
          ...room,
          rev: room.rev + 1,
          phase: 'scenario',
          editionIndex: nextIndex,
          timerStatus: 'idle',
          endsAt: null,
          pausedRemainingMs: null,
          pauseReason: null,
          readyA: false,
          readyB: false,
          expiresAt: computeExpiresAt(now),
        };
      }

      return {
        ...room,
        rev: room.rev + 1,
        phase: 'closing',
        timerStatus: 'idle',
        endsAt: null,
        pausedRemainingMs: null,
        pauseReason: null,
        readyA: false,
        readyB: false,
        expiresAt: computeExpiresAt(now),
      };
    }

    default:
      return assertNever(action);
  }
}
