import { create } from 'zustand';

import { roomApi as defaultRoomApi } from '@/api';
import type { StorageLike } from '@/api/localRoomApi';
import type { ConnectionStatus, RoomApi, Unsubscribe } from '@/api/roomApi';
import { getScenario, pickScenarioIds } from '@/content/scenarios';
import { normalizeCode } from '@/domain/codes';
import { RoomError } from '@/domain/roomMachine';
import type {
  AppErrorCode,
  PauseReason,
  RoomAction,
  RoomState,
  Slot,
} from '@/domain/types';

export const SLOT_STORAGE_PREFIX = 'hearsay:slot:';
const DEFAULT_SCENARIO_COUNT = 5;
const DEFAULT_DURATION_MS = 600_000;

export type StoreConnectionStatus = 'idle' | ConnectionStatus;

export interface RoomStoreState {
  connection: StoreConnectionStatus;
  error: AppErrorCode | null;
  slot: Slot | null;
  room: RoomState | null;
  partnerOnline: boolean;
  clockOffsetMs: number;
}

export interface RoomStoreActions {
  createRoom(scenarioIds?: string[]): Promise<RoomState | null>;
  joinRoom(code: string): Promise<RoomState | null>;
  rejoin(code: string): Promise<RoomState | null>;
  leave(): void;
  clearError(): void;
  ready(durationMs?: number): Promise<void>;
  reveal(): Promise<void>;
  next(): Promise<void>;
  pause(reason?: PauseReason): Promise<void>;
  resume(): Promise<void>;
  addTime(seconds: number): Promise<void>;
}

export type RoomStore = RoomStoreState & RoomStoreActions;

export interface RoomStoreDependencies {
  api?: RoomApi;
  storage?: StorageLike | null;
  now?: () => number;
}

const APP_ERROR_CODES: ReadonlySet<string> = new Set<AppErrorCode>([
  'NOT_FOUND',
  'ROOM_FULL',
  'EXPIRED',
  'INVALID_ACTION',
  'NETWORK',
  'UNKNOWN',
]);

function isAppErrorCode(value: unknown): value is AppErrorCode {
  return typeof value === 'string' && APP_ERROR_CODES.has(value);
}

export function mapErrorToCode(error: unknown): AppErrorCode {
  if (error instanceof RoomError) {
    return error.code;
  }

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    if (isAppErrorCode(code)) {
      return code;
    }
  }

  if (error instanceof TypeError) {
    return 'NETWORK';
  }

  if (error instanceof Error) {
    if (/network|fetch|offline|timeout|connection/i.test(error.message)) {
      return 'NETWORK';
    }
  }

  return 'UNKNOWN';
}

export function computeClockOffsetMs(
  requestStartMs: number,
  serverNowMs: number,
  responseEndMs: number,
): number {
  const midpointMs = (requestStartMs + responseEndMs) / 2;
  return Math.round(serverNowMs - midpointMs);
}

function slotStorageKey(code: string): string {
  return `${SLOT_STORAGE_PREFIX}${normalizeCode(code)}`;
}

function getBrowserStorage(): StorageLike | null {
  if (typeof globalThis.localStorage === 'undefined') {
    return null;
  }
  return globalThis.localStorage;
}

function readPersistedSlot(storage: StorageLike | null, code: string): Slot | null {
  if (storage === null) {
    return null;
  }
  try {
    const value = storage.getItem(slotStorageKey(code));
    return value === 'a' || value === 'b' ? value : null;
  } catch {
    return null;
  }
}

function writePersistedSlot(
  storage: StorageLike | null,
  code: string,
  slot: Slot,
): void {
  if (storage === null) {
    return;
  }
  try {
    storage.setItem(slotStorageKey(code), slot);
  } catch {
    // Ignore storage quota or privacy-mode failures.
  }
}

function resolveDurationMs(room: RoomState, explicitDurationMs?: number): number {
  if (explicitDurationMs !== undefined) {
    return explicitDurationMs;
  }
  const scenarioId = room.scenarioIds[room.editionIndex];
  if (!scenarioId) {
    return DEFAULT_DURATION_MS;
  }
  try {
    return getScenario(scenarioId).durationSeconds * 1000;
  } catch {
    return DEFAULT_DURATION_MS;
  }
}

const INITIAL_STATE: RoomStoreState = {
  connection: 'idle',
  error: null,
  slot: null,
  room: null,
  partnerOnline: false,
  clockOffsetMs: 0,
};

export function createRoomStore(dependencies: RoomStoreDependencies = {}) {
  const api = dependencies.api ?? defaultRoomApi;
  const now = dependencies.now ?? (() => Date.now());
  const resolveStorage = (): StorageLike | null =>
    dependencies.storage !== undefined ? dependencies.storage : getBrowserStorage();

  let activeUnsubscribe: Unsubscribe | null = null;
  let sessionSeq = 0;

  function teardownSubscription(): void {
    sessionSeq += 1;
    if (activeUnsubscribe !== null) {
      const prev = activeUnsubscribe;
      activeUnsubscribe = null;
      prev();
    }
  }

  async function measureClockOffset(): Promise<number> {
    try {
      const startedAt = now();
      const serverTime = await api.serverNow();
      const finishedAt = now();
      return computeClockOffsetMs(startedAt, serverTime, finishedAt);
    } catch {
      return 0;
    }
  }

  return create<RoomStore>((set, get) => {
    function applyIncomingRoom(incoming: RoomState, expectedSeq: number): void {
      if (expectedSeq !== sessionSeq) {
        return;
      }
      set((state) => {
        if (
          state.room !== null &&
          state.room.code === incoming.code &&
          incoming.rev <= state.room.rev
        ) {
          return state;
        }
        return { room: incoming };
      });
    }

    function attachSubscription(code: string, slot: Slot, mySeq: number): void {
      if (mySeq !== sessionSeq) {
        return;
      }
      activeUnsubscribe = api.subscribe(code, slot, {
        onRoom(incoming) {
          applyIncomingRoom(incoming, mySeq);
        },
        onPartnerPresence(online) {
          if (mySeq !== sessionSeq) {
            return;
          }
          set({ partnerOnline: online });
        },
        onStatus(status) {
          if (mySeq !== sessionSeq) {
            return;
          }
          set({ connection: status });
        },
      });
    }

    async function dispatchRoomAction(action: RoomAction): Promise<void> {
      const currentRoom = get().room;
      if (currentRoom === null) {
        return;
      }
      const mySeq = sessionSeq;
      try {
        const updated = await api.dispatch(currentRoom.code, action);
        if (mySeq !== sessionSeq) {
          return;
        }
        set({ error: null });
        applyIncomingRoom(updated, mySeq);
      } catch (error) {
        if (mySeq !== sessionSeq) {
          return;
        }
        const code = mapErrorToCode(error);
        if (code === 'EXPIRED' || code === 'NOT_FOUND') {
          teardownSubscription();
          set({
            ...INITIAL_STATE,
            error: code,
          });
          return;
        }
        set({ error: code });
      }
    }

    return {
      ...INITIAL_STATE,

      async createRoom(scenarioIds?: string[]): Promise<RoomState | null> {
        teardownSubscription();
        const mySeq = sessionSeq;
        set({
          ...INITIAL_STATE,
          connection: 'connecting',
        });

        try {
          const ids = scenarioIds ?? pickScenarioIds(DEFAULT_SCENARIO_COUNT);
          const { room, slot } = await api.createRoom(ids);
          const clockOffsetMs = await measureClockOffset();

          if (mySeq !== sessionSeq) {
            return null;
          }

          writePersistedSlot(resolveStorage(), room.code, slot);
          set({ slot, clockOffsetMs, error: null });
          applyIncomingRoom(room, mySeq);
          attachSubscription(room.code, slot, mySeq);
          return room;
        } catch (error) {
          if (mySeq !== sessionSeq) {
            return null;
          }
          set({
            connection: 'error',
            error: mapErrorToCode(error),
          });
          return null;
        }
      },

      async joinRoom(code: string): Promise<RoomState | null> {
        teardownSubscription();
        const mySeq = sessionSeq;
        const normalized = normalizeCode(code);
        set({
          ...INITIAL_STATE,
          connection: 'connecting',
        });

        try {
          const { room, slot } = await api.joinRoom(normalized);
          const clockOffsetMs = await measureClockOffset();

          if (mySeq !== sessionSeq) {
            return null;
          }

          writePersistedSlot(resolveStorage(), room.code, slot);
          set({ slot, clockOffsetMs, error: null });
          applyIncomingRoom(room, mySeq);
          attachSubscription(room.code, slot, mySeq);
          return room;
        } catch (error) {
          if (mySeq !== sessionSeq) {
            return null;
          }
          set({
            connection: 'error',
            error: mapErrorToCode(error),
          });
          return null;
        }
      },

      async rejoin(code: string): Promise<RoomState | null> {
        teardownSubscription();
        const mySeq = sessionSeq;
        const normalized = normalizeCode(code);
        set({
          ...INITIAL_STATE,
          connection: 'connecting',
        });

        try {
          const existing = await api.getRoom(normalized);
          if (mySeq !== sessionSeq) {
            return null;
          }

          if (existing === null) {
            set({ connection: 'idle', error: 'NOT_FOUND' });
            return null;
          }

          const storage = resolveStorage();
          const persistedSlot = readPersistedSlot(storage, existing.code);
          const canReclaim =
            (persistedSlot === 'a' && existing.joinedA) ||
            (persistedSlot === 'b' && existing.joinedB);

          if (canReclaim && persistedSlot !== null) {
            const clockOffsetMs = await measureClockOffset();
            if (mySeq !== sessionSeq) {
              return null;
            }
            set({ slot: persistedSlot, clockOffsetMs, error: null });
            applyIncomingRoom(existing, mySeq);
            attachSubscription(existing.code, persistedSlot, mySeq);
            return existing;
          }

          if (existing.phase === 'lobby' && !existing.joinedB) {
            const { room, slot } = await api.joinRoom(existing.code);
            const clockOffsetMs = await measureClockOffset();
            if (mySeq !== sessionSeq) {
              return null;
            }
            writePersistedSlot(storage, room.code, slot);
            set({ slot, clockOffsetMs, error: null });
            applyIncomingRoom(room, mySeq);
            attachSubscription(room.code, slot, mySeq);
            return room;
          }

          set({ connection: 'idle', error: 'ROOM_FULL' });
          return null;
        } catch (error) {
          if (mySeq !== sessionSeq) {
            return null;
          }
          set({
            connection: 'error',
            error: mapErrorToCode(error),
          });
          return null;
        }
      },

      leave(): void {
        teardownSubscription();
        set({ ...INITIAL_STATE });
      },

      clearError(): void {
        set({ error: null });
      },

      async ready(durationMs?: number): Promise<void> {
        const { room, slot } = get();
        if (room === null || slot === null) {
          return;
        }
        await dispatchRoomAction({
          type: 'ready',
          slot,
          durationMs: resolveDurationMs(room, durationMs),
        });
      },

      async reveal(): Promise<void> {
        await dispatchRoomAction({ type: 'reveal' });
      },

      async next(): Promise<void> {
        await dispatchRoomAction({ type: 'next' });
      },

      async pause(reason: PauseReason = 'manual'): Promise<void> {
        await dispatchRoomAction({ type: 'pause', reason });
      },

      async resume(): Promise<void> {
        await dispatchRoomAction({ type: 'resume' });
      },

      async addTime(seconds: number): Promise<void> {
        await dispatchRoomAction({ type: 'addTime', seconds });
      },
    };
  });
}

export const useRoomStore = createRoomStore();
