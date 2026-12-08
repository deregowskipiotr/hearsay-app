import type { RoomApi, RoomSubscriptionHandlers, Unsubscribe } from '@/api/roomApi';
import { generateRoomCode, normalizeCode } from '@/domain/codes';
import {
  RoomError,
  applyAction,
  createRoomState,
  joinRoomState,
} from '@/domain/roomMachine';
import type { RoomAction, RoomState, Slot } from '@/domain/types';

const ROOM_STORAGE_PREFIX = 'hearsay:room:';
const CHANNEL_PREFIX = 'hearsay:channel:';
const LOCK_PREFIX = 'hearsay:lock:';
const LOCAL_HEARTBEAT_INTERVAL_MS = 2_000;
export const LOCAL_PARTNER_TIMEOUT_MS = 6_000;
const PRESENCE_CHECK_INTERVAL_MS = 1_000;
const MAX_CODE_GENERATION_ATTEMPTS = 32;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BroadcastChannelLike {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(message: unknown): void;
  close(): void;
}

export interface LocalRoomApiOptions {
  storage?: StorageLike;
  createChannel?: (name: string) => BroadcastChannelLike;
  now?: () => number;
  random?: () => number;
}

type LocalChannelMessage =
  | { type: 'room'; room: RoomState }
  | { type: 'hello'; slot: Slot; sentAt: number }
  | { type: 'heartbeat'; slot: Slot; sentAt: number }
  | { type: 'leave'; slot: Slot };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSlot(value: unknown): value is Slot {
  return value === 'a' || value === 'b';
}

function isRoomState(value: unknown): value is RoomState {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.code === 'string' &&
    typeof value.rev === 'number' &&
    typeof value.phase === 'string' &&
    typeof value.editionIndex === 'number' &&
    Array.isArray(value.scenarioIds) &&
    typeof value.joinedA === 'boolean' &&
    typeof value.joinedB === 'boolean' &&
    typeof value.readyA === 'boolean' &&
    typeof value.readyB === 'boolean' &&
    typeof value.timerStatus === 'string' &&
    typeof value.expiresAt === 'string'
  );
}

function parseChannelMessage(data: unknown): LocalChannelMessage | null {
  if (!isRecord(data) || typeof data.type !== 'string') {
    return null;
  }

  switch (data.type) {
    case 'room':
      return isRoomState(data.room) ? { type: 'room', room: data.room } : null;
    case 'hello':
      return isSlot(data.slot) && typeof data.sentAt === 'number'
        ? { type: 'hello', slot: data.slot, sentAt: data.sentAt }
        : null;
    case 'heartbeat':
      return isSlot(data.slot) && typeof data.sentAt === 'number'
        ? { type: 'heartbeat', slot: data.slot, sentAt: data.sentAt }
        : null;
    case 'leave':
      return isSlot(data.slot) ? { type: 'leave', slot: data.slot } : null;
    default:
      return null;
  }
}

function roomStorageKey(code: string): string {
  return `${ROOM_STORAGE_PREFIX}${normalizeCode(code)}`;
}

function roomChannelName(code: string): string {
  return `${CHANNEL_PREFIX}${normalizeCode(code)}`;
}

function isExpired(room: RoomState, nowMs: number): boolean {
  const expiresAtMs = Date.parse(room.expiresAt);
  return Number.isNaN(expiresAtMs) || nowMs >= expiresAtMs;
}

function getDefaultStorage(): StorageLike {
  if (typeof globalThis.localStorage === 'undefined') {
    throw new RoomError('UNKNOWN', 'localStorage is not available in this environment.');
  }
  return globalThis.localStorage;
}

function getDefaultChannelFactory(): (name: string) => BroadcastChannelLike {
  if (typeof globalThis.BroadcastChannel === 'undefined') {
    throw new RoomError('UNKNOWN', 'BroadcastChannel is not available in this environment.');
  }
  return (name: string) => new globalThis.BroadcastChannel(name);
}

function withRoomLock<T>(code: string, fn: () => T): Promise<T> {
  const locks = globalThis.navigator?.locks;
  if (locks && typeof locks.request === 'function') {
    return locks.request(`${LOCK_PREFIX}${normalizeCode(code)}`, () => fn());
  }
  return Promise.resolve().then(fn);
}

export function createLocalRoomApi(options: LocalRoomApiOptions = {}): RoomApi {
  const getStorage = (): StorageLike => options.storage ?? getDefaultStorage();
  const makeChannel = (name: string): BroadcastChannelLike => {
    const factory = options.createChannel ?? getDefaultChannelFactory();
    return factory(name);
  };
  const now = options.now ?? (() => Date.now());
  const random = options.random ?? Math.random;

  function readRoomRaw(code: string): RoomState | null {
    const raw = getStorage().getItem(roomStorageKey(code));
    if (raw === null) {
      return null;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      return isRoomState(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeRoom(room: RoomState): void {
    getStorage().setItem(roomStorageKey(room.code), JSON.stringify(room));
  }

  function broadcastRoom(room: RoomState): void {
    const channel = makeChannel(roomChannelName(room.code));
    try {
      const message: LocalChannelMessage = { type: 'room', room };
      channel.postMessage(message);
    } finally {
      channel.close();
    }
  }

  return {
    async createRoom(scenarioIds: string[]): Promise<{ room: RoomState; slot: 'a' }> {
      const currentNow = now();
      let code = generateRoomCode(random);

      for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt += 1) {
        const existing = readRoomRaw(code);
        if (existing === null || isExpired(existing, currentNow)) {
          break;
        }
        code = generateRoomCode(random);
      }

      const room = createRoomState(code, scenarioIds, currentNow);
      writeRoom(room);
      broadcastRoom(room);
      return { room, slot: 'a' };
    },

    async joinRoom(code: string): Promise<{ room: RoomState; slot: 'b' }> {
      const normalized = normalizeCode(code);
      return withRoomLock(normalized, () => {
        const currentNow = now();
        const existing = readRoomRaw(normalized);

        if (existing === null) {
          throw new RoomError('NOT_FOUND', `Room "${normalized}" not found.`);
        }

        const nextRoom = joinRoomState(existing, currentNow);
        writeRoom(nextRoom);
        broadcastRoom(nextRoom);
        return { room: nextRoom, slot: 'b' as const };
      });
    },

    async getRoom(code: string): Promise<RoomState | null> {
      const normalized = normalizeCode(code);
      const existing = readRoomRaw(normalized);

      if (existing === null) {
        return null;
      }

      if (isExpired(existing, now())) {
        throw new RoomError('EXPIRED', `Room "${normalized}" has expired.`);
      }

      return existing;
    },

    async dispatch(code: string, action: RoomAction): Promise<RoomState> {
      const normalized = normalizeCode(code);
      return withRoomLock(normalized, () => {
        const currentNow = now();
        // Re-read the latest persisted state immediately before applying the transition.
        const existing = readRoomRaw(normalized);

        if (existing === null) {
          throw new RoomError('NOT_FOUND', `Room "${normalized}" not found.`);
        }

        const nextRoom = applyAction(existing, action, currentNow);
        if (nextRoom !== existing) {
          writeRoom(nextRoom);
          broadcastRoom(nextRoom);
        }
        return nextRoom;
      });
    },

    subscribe(
      code: string,
      slot: Slot,
      handlers: RoomSubscriptionHandlers,
    ): Unsubscribe {
      const normalized = normalizeCode(code);
      let active = true;
      let partnerOnline = false;
      let lastPartnerSeenAt: number | null = null;

      handlers.onStatus('connecting');

      let channel: BroadcastChannelLike;
      try {
        channel = makeChannel(roomChannelName(normalized));
      } catch {
        handlers.onStatus('error');
        return () => {
          active = false;
        };
      }

      const setPartnerOnline = (online: boolean): void => {
        if (!active || partnerOnline === online) {
          return;
        }
        partnerOnline = online;
        handlers.onPartnerPresence(online);
      };

      const post = (message: LocalChannelMessage): void => {
        if (!active) {
          return;
        }
        channel.postMessage(message);
      };

      channel.onmessage = (event: MessageEvent<unknown>): void => {
        if (!active) {
          return;
        }
        const message = parseChannelMessage(event.data);
        if (message === null) {
          return;
        }

        switch (message.type) {
          case 'room':
            if (normalizeCode(message.room.code) === normalized) {
              handlers.onRoom(message.room);
            }
            break;

          case 'hello':
            if (message.slot !== slot) {
              lastPartnerSeenAt = now();
              setPartnerOnline(true);
              post({ type: 'heartbeat', slot, sentAt: now() });
            }
            break;

          case 'heartbeat':
            if (message.slot !== slot) {
              lastPartnerSeenAt = now();
              setPartnerOnline(true);
            }
            break;

          case 'leave':
            if (message.slot !== slot) {
              lastPartnerSeenAt = null;
              setPartnerOnline(false);
            }
            break;

          default: {
            const exhaustive: never = message;
            throw new Error(`Unexpected channel message: ${String(exhaustive)}`);
          }
        }
      };

      handlers.onStatus('connected');
      post({ type: 'hello', slot, sentAt: now() });

      const heartbeatIntervalId = setInterval(() => {
        post({ type: 'heartbeat', slot, sentAt: now() });
      }, LOCAL_HEARTBEAT_INTERVAL_MS);

      const presenceCheckIntervalId = setInterval(() => {
        if (!active || !partnerOnline || lastPartnerSeenAt === null) {
          return;
        }
        if (now() - lastPartnerSeenAt >= LOCAL_PARTNER_TIMEOUT_MS) {
          setPartnerOnline(false);
        }
      }, PRESENCE_CHECK_INTERVAL_MS);

      return () => {
        if (!active) {
          return;
        }
        try {
          channel.postMessage({ type: 'leave', slot } satisfies LocalChannelMessage);
        } catch {
          // Ignore errors if the channel is already closed.
        }
        active = false;
        clearInterval(heartbeatIntervalId);
        clearInterval(presenceCheckIntervalId);
        channel.onmessage = null;
        channel.close();
      };
    },

    async serverNow(): Promise<number> {
      return now();
    },
  };
}
