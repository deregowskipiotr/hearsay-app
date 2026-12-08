import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  LOCAL_PARTNER_TIMEOUT_MS,
  createLocalRoomApi,
  type BroadcastChannelLike,
  type StorageLike,
} from '@/api/localRoomApi';
import type { RoomApi, RoomSubscriptionHandlers } from '@/api/roomApi';
import { SCENARIOS } from '@/content/scenarios';
import { ROOM_TTL_MS, RoomError, createRoomState } from '@/domain/roomMachine';
import type { RoomState } from '@/domain/types';
import {
  SLOT_STORAGE_PREFIX,
  computeClockOffsetMs,
  createRoomStore,
  mapErrorToCode,
} from '@/state/roomStore';

class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }
}

class BroadcastHub {
  private readonly channels = new Map<string, Set<SimulatedChannel>>();

  createChannel = (name: string): BroadcastChannelLike => {
    const channel = new SimulatedChannel(name, this);
    let set = this.channels.get(name);
    if (!set) {
      set = new Set();
      this.channels.set(name, set);
    }
    set.add(channel);
    return channel;
  };

  broadcast(sender: SimulatedChannel, data: unknown): void {
    const peers = this.channels.get(sender.name);
    if (!peers) {
      return;
    }
    for (const peer of peers) {
      if (peer !== sender && !peer.closed && peer.onmessage !== null) {
        peer.onmessage({ data } as MessageEvent<unknown>);
      }
    }
  }

  remove(channel: SimulatedChannel): void {
    this.channels.get(channel.name)?.delete(channel);
  }

  activeCount(name: string): number {
    return this.channels.get(name)?.size ?? 0;
  }
}

class SimulatedChannel implements BroadcastChannelLike {
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  closed = false;
  readonly name: string;
  private readonly hub: BroadcastHub;

  constructor(name: string, hub: BroadcastHub) {
    this.name = name;
    this.hub = hub;
  }

  postMessage(message: unknown): void {
    if (this.closed) {
      return;
    }
    this.hub.broadcast(this, message);
  }

  close(): void {
    this.closed = true;
    this.onmessage = null;
    this.hub.remove(this);
  }
}

const FIVE_IDS = SCENARIOS.slice(0, 5).map((scenario) => scenario.id);

afterEach(() => {
  vi.useRealTimers();
});

describe('roomStore & localRoomApi', () => {
  it('synchronizes two simulated tabs across create, join, actions, presence, and clean leave', async () => {
    vi.useFakeTimers();
    let clock = Date.UTC(2026, 5, 1, 18, 0, 0);
    const storage = new MemoryStorage();
    const hub = new BroadcastHub();

    const apiA = createLocalRoomApi({
      storage,
      createChannel: hub.createChannel,
      now: () => clock,
      random: () => 0,
    });
    const apiB = createLocalRoomApi({
      storage,
      createChannel: hub.createChannel,
      now: () => clock,
      random: () => 0.5,
    });

    const storeA = createRoomStore({ api: apiA, storage, now: () => clock });
    const storeB = createRoomStore({ api: apiB, storage, now: () => clock });

    const created = await storeA.getState().createRoom(FIVE_IDS);
    expect(created).not.toBeNull();
    const code = created?.code ?? '';
    expect(storeA.getState().slot).toBe('a');
    expect(storeA.getState().connection).toBe('connected');
    expect(storage.getItem(`${SLOT_STORAGE_PREFIX}${code}`)).toBe('a');

    clock += 1_000;
    const joined = await storeB.getState().joinRoom(code);
    expect(joined?.phase).toBe('intro');
    expect(storeB.getState().slot).toBe('b');

    // Tab A received the room transition and presence immediately via BroadcastChannel
    expect(storeA.getState().room?.phase).toBe('intro');
    expect(storeA.getState().partnerOnline).toBe(true);
    expect(storeB.getState().partnerOnline).toBe(true);

    // Both ready in intro -> scenario reading
    clock += 1_000;
    await storeA.getState().ready();
    expect(storeB.getState().room?.readyA).toBe(true);

    clock += 1_000;
    await storeB.getState().ready();
    expect(storeA.getState().room?.phase).toBe('scenario');
    expect(storeA.getState().room?.timerStatus).toBe('idle');

    // Both ready in reading -> timer running
    clock += 1_000;
    await storeA.getState().ready();
    clock += 1_000;
    await storeB.getState().ready();
    expect(storeA.getState().room?.timerStatus).toBe('running');
    expect(storeB.getState().room?.timerStatus).toBe('running');

    // Pause, addTime, resume, reveal, next
    clock += 10_000;
    await storeA.getState().pause('manual');
    expect(storeB.getState().room?.timerStatus).toBe('paused');

    clock += 2_000;
    await storeB.getState().addTime(120);
    expect(storeA.getState().room?.pausedRemainingMs).toBe(710_000);

    clock += 1_000;
    await storeA.getState().resume();
    expect(storeB.getState().room?.timerStatus).toBe('running');

    clock += 1_000;
    await storeB.getState().reveal();
    expect(storeA.getState().room?.phase).toBe('reveal');

    clock += 1_000;
    await storeA.getState().next();
    expect(storeB.getState().room?.phase).toBe('scenario');
    expect(storeB.getState().room?.editionIndex).toBe(1);

    // Leave cleans up channels and notifies partner offline
    storeB.getState().leave();
    expect(storeB.getState().room).toBeNull();
    expect(storeB.getState().connection).toBe('idle');
    expect(storeA.getState().partnerOnline).toBe(false);

    storeA.getState().leave();
    expect(hub.activeCount(`hearsay:channel:${code}`)).toBe(0);
  });

  it('marks partner offline after 6 seconds without heartbeats', async () => {
    vi.useFakeTimers();
    let clock = Date.UTC(2026, 5, 1, 18, 0, 0);
    const storage = new MemoryStorage();
    const hub = new BroadcastHub();

    const apiA = createLocalRoomApi({
      storage,
      createChannel: hub.createChannel,
      now: () => clock,
      random: () => 0,
    });

    const { room } = await apiA.createRoom(FIVE_IDS);
    const presenceEvents: boolean[] = [];

    const unsubA = apiA.subscribe(room.code, 'a', {
      onRoom: () => {},
      onPartnerPresence: (online) => {
        presenceEvents.push(online);
      },
      onStatus: () => {},
    });

    // Simulate partner tab sending one heartbeat and then vanishing silently (tab crash)
    const silentPartnerChannel = hub.createChannel(`hearsay:channel:${room.code}`);
    silentPartnerChannel.postMessage({
      type: 'heartbeat',
      slot: 'b',
      sentAt: clock,
    });
    expect(presenceEvents).toEqual([true]);

    // Advance 5 seconds -> still online
    clock += 5_000;
    vi.advanceTimersByTime(5_000);
    expect(presenceEvents).toEqual([true]);

    // Cross 6 seconds -> marked offline
    clock += LOCAL_PARTNER_TIMEOUT_MS - 5_000;
    vi.advanceTimersByTime(1_000);
    expect(presenceEvents).toEqual([true, false]);

    silentPartnerChannel.close();
    unsubA();
  });

  it('persists slot in localStorage and reclaims it on rejoin after reload', async () => {
    let clock = Date.UTC(2026, 5, 1, 18, 0, 0);
    const storage = new MemoryStorage();
    const hub = new BroadcastHub();
    const api = createLocalRoomApi({
      storage,
      createChannel: hub.createChannel,
      now: () => clock,
      random: () => 0,
    });

    const firstTab = createRoomStore({ api, storage, now: () => clock });
    const created = await firstTab.getState().createRoom(FIVE_IDS);
    expect(created).not.toBeNull();
    const code = created?.code ?? '';

    const secondTab = createRoomStore({
      api,
      storage: new MemoryStorage(),
      now: () => clock,
    });
    await secondTab.getState().joinRoom(code);

    // Reload tab A (fresh store sharing localStorage)
    clock += 2_000;
    const reloadedTabA = createRoomStore({ api, storage, now: () => clock });
    const reclaimed = await reloadedTabA.getState().rejoin(code);
    expect(reclaimed?.phase).toBe('intro');
    expect(reloadedTabA.getState().slot).toBe('a');
    expect(reloadedTabA.getState().error).toBeNull();

    // Unrelated third browser without saved slot gets ROOM_FULL
    const outsider = createRoomStore({
      api,
      storage: new MemoryStorage(),
      now: () => clock,
    });
    const outsiderResult = await outsider.getState().rejoin(code);
    expect(outsiderResult).toBeNull();
    expect(outsider.getState().error).toBe('ROOM_FULL');

    firstTab.getState().leave();
    secondTab.getState().leave();
    reloadedTabA.getState().leave();
    outsider.getState().leave();
  });

  it('ignores realtime updates with rev lower than current rev and computes midpoint clock offset', async () => {
    const baseNow = Date.UTC(2026, 5, 1, 18, 0, 0);
    const roomRev5: RoomState = {
      ...createRoomState('PLUM-42', FIVE_IDS, baseNow),
      rev: 5,
      phase: 'intro',
      joinedB: true,
    };

    const subscriptionBox: { current: RoomSubscriptionHandlers | null } = {
      current: null,
    };
    let clientClockCalls = 0;
    const clientClockSequence = [1_000, 1_100]; // midpoint = 1_050

    const mockApi: RoomApi = {
      async createRoom() {
        return { room: roomRev5, slot: 'a' };
      },
      async joinRoom() {
        return { room: roomRev5, slot: 'b' };
      },
      async getRoom() {
        return roomRev5;
      },
      async dispatch() {
        return roomRev5;
      },
      subscribe(_code, _slot, handlers) {
        subscriptionBox.current = handlers;
        handlers.onStatus('connected');
        return () => {
          subscriptionBox.current = null;
        };
      },
      async serverNow() {
        // Server is +450ms ahead of midpoint 1_050 -> 1_500
        return 1_500;
      },
    };

    const store = createRoomStore({
      api: mockApi,
      storage: null,
      now: () => {
        const value = clientClockSequence[clientClockCalls] ?? 1_100;
        clientClockCalls += 1;
        return value;
      },
    });

    await store.getState().createRoom(FIVE_IDS);
    expect(store.getState().clockOffsetMs).toBe(450);
    expect(store.getState().room?.rev).toBe(5);

    // Lower rev update is ignored
    const staleRev3: RoomState = { ...roomRev5, rev: 3, phase: 'lobby' };
    subscriptionBox.current?.onRoom(staleRev3);
    expect(store.getState().room?.rev).toBe(5);
    expect(store.getState().room?.phase).toBe('intro');

    // Higher rev update is accepted
    const newerRev6: RoomState = { ...roomRev5, rev: 6, readyA: true };
    subscriptionBox.current?.onRoom(newerRev6);
    expect(store.getState().room?.rev).toBe(6);
    expect(store.getState().room?.readyA).toBe(true);

    store.getState().leave();
  });

  it('throws EXPIRED from getRoom for expired rooms and maps errors to AppErrorCode', async () => {
    let clock = Date.UTC(2026, 5, 1, 18, 0, 0);
    const storage = new MemoryStorage();
    const hub = new BroadcastHub();
    const api = createLocalRoomApi({
      storage,
      createChannel: hub.createChannel,
      now: () => clock,
      random: () => 0,
    });

    expect(await api.getRoom('PLUM-99')).toBeNull();

    const { room } = await api.createRoom(FIVE_IDS);
    clock += ROOM_TTL_MS;

    await expect(api.getRoom(room.code)).rejects.toMatchObject({
      code: 'EXPIRED',
    });

    const store = createRoomStore({ api, storage, now: () => clock });
    const result = await store.getState().rejoin(room.code);
    expect(result).toBeNull();
    expect(store.getState().error).toBe('EXPIRED');

    expect(mapErrorToCode(new RoomError('ROOM_FULL'))).toBe('ROOM_FULL');
    expect(mapErrorToCode(new TypeError('Failed to fetch'))).toBe('NETWORK');
    expect(mapErrorToCode(new Error('Something unexpected'))).toBe('UNKNOWN');
    expect(computeClockOffsetMs(1_000, 1_500, 1_200)).toBe(400);
  });

  it('handles simultaneous both-ready calls, mid-session EXPIRED teardown, and clearError', async () => {
    let clock = Date.UTC(2026, 5, 1, 18, 0, 0);
    const storageA = new MemoryStorage();
    const storageB = new MemoryStorage();
    const sharedRoomStorage = new MemoryStorage();
    const hub = new BroadcastHub();

    const apiA = createLocalRoomApi({
      storage: sharedRoomStorage,
      createChannel: hub.createChannel,
      now: () => clock,
      random: () => 0,
    });
    const apiB = createLocalRoomApi({
      storage: sharedRoomStorage,
      createChannel: hub.createChannel,
      now: () => clock,
      random: () => 0.5,
    });

    const storeA = createRoomStore({ api: apiA, storage: storageA, now: () => clock });
    const storeB = createRoomStore({ api: apiB, storage: storageB, now: () => clock });

    const created = await storeA.getState().createRoom(FIVE_IDS);
    const code = created?.code ?? '';
    await storeB.getState().joinRoom(code);

    // Simultaneous ready from both tabs in intro
    await Promise.all([storeA.getState().ready(), storeB.getState().ready()]);
    expect(storeA.getState().room?.phase).toBe('scenario');
    expect(storeB.getState().room?.phase).toBe('scenario');
    expect(storeA.getState().room?.timerStatus).toBe('idle');

    // Simultaneous ready from both tabs in reading -> timer starts cleanly
    await Promise.all([storeA.getState().ready(), storeB.getState().ready()]);
    expect(storeA.getState().room?.timerStatus).toBe('running');
    expect(storeB.getState().room?.timerStatus).toBe('running');

    // Expire room mid-session -> dispatch clears room and tears down channel
    clock += ROOM_TTL_MS + 1_000;
    await storeA.getState().reveal();
    expect(storeA.getState().room).toBeNull();
    expect(storeA.getState().error).toBe('EXPIRED');

    // clearError resets stale error cleanly
    storeA.getState().clearError();
    expect(storeA.getState().error).toBeNull();

    storeB.getState().leave();
    expect(hub.activeCount(`hearsay:channel:${code}`)).toBe(0);
  });
});
