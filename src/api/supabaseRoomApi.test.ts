import { PostgrestError, type RealtimePresenceState } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import migrationSql from '../../supabase/migrations/0001_rooms.sql?raw';

import type { ConnectionStatus } from '@/api/roomApi';
import {
  createSupabaseRoomApi,
  hasPresenceForSlot,
  isUniqueViolationError,
  mapRealtimeStatus,
  mapSupabaseError,
  parseRoomRow,
  rowToRoomState,
  type HearsaySupabaseClient,
  type RoomRow,
} from '@/api/supabaseRoomApi';
import { SCENARIOS } from '@/content/scenarios';
import { RoomError, ROOM_TTL_MS } from '@/domain/roomMachine';
import type { RoomState } from '@/domain/types';

const FIVE_IDS = SCENARIOS.slice(0, 5).map((scenario) => scenario.id);
const BASE_NOW = Date.UTC(2026, 5, 1, 18, 0, 0);

function makeRow(overrides: Partial<RoomRow> = {}): RoomRow {
  return {
    code: 'PLUM-42',
    rev: 1,
    phase: 'lobby',
    edition_index: 0,
    scenario_ids: [...FIVE_IDS],
    joined_a: true,
    joined_b: false,
    ready_a: false,
    ready_b: false,
    timer_status: 'idle',
    ends_at: null,
    paused_remaining_ms: null,
    pause_reason: null,
    expires_at: new Date(BASE_NOW + ROOM_TTL_MS).toISOString(),
    ...overrides,
  };
}

interface MockChannelHarness {
  emitPostgresChange(row: RoomRow): void;
  emitPresenceSync(state: RealtimePresenceState<Record<string, unknown>>): void;
  emitStatus(status: 'SUBSCRIBED' | 'TIMED_OUT' | 'CLOSED' | 'CHANNEL_ERROR'): void;
  trackCalls: unknown[];
  untrackCalled: boolean;
}

function createMockSupabaseClient(config: {
  rpcImpl?: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: PostgrestError | null }>;
  selectRow?: () => Promise<{ data: RoomRow | null; error: PostgrestError | null }>;
}) {
  let presenceState: RealtimePresenceState<Record<string, unknown>> = {};
  let postgresCallback: ((payload: { new: unknown }) => void) | null = null;
  let presenceSyncCallback: (() => void) | null = null;
  let subscribeCallback:
    | ((status: 'SUBSCRIBED' | 'TIMED_OUT' | 'CLOSED' | 'CHANNEL_ERROR') => void)
    | null = null;

  const trackCalls: unknown[] = [];
  let untrackCalled = false;
  let removeChannelCalls = 0;

  const mockChannel = {
    on(
      type: string,
      filter: { event?: string },
      callback: (payload?: { new: unknown }) => void,
    ) {
      if (type === 'postgres_changes') {
        postgresCallback = callback as (payload: { new: unknown }) => void;
      } else if (type === 'presence' && filter.event === 'sync') {
        presenceSyncCallback = callback as () => void;
      }
      return mockChannel;
    },
    subscribe(
      callback: (
        status: 'SUBSCRIBED' | 'TIMED_OUT' | 'CLOSED' | 'CHANNEL_ERROR',
      ) => void,
    ) {
      subscribeCallback = callback;
      return mockChannel;
    },
    presenceState() {
      return presenceState;
    },
    async track(payload: unknown) {
      trackCalls.push(payload);
      return 'ok' as const;
    },
    async untrack() {
      untrackCalled = true;
      return 'ok' as const;
    },
  };

  const client = {
    rpc: vi.fn((fn: string, args?: Record<string, unknown>) => {
      if (config.rpcImpl) {
        return config.rpcImpl(fn, args);
      }
      return Promise.resolve({ data: makeRow(), error: null });
    }),
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(() =>
            config.selectRow
              ? config.selectRow()
              : Promise.resolve({ data: makeRow(), error: null }),
          ),
        })),
      })),
    })),
    channel: vi.fn(() => mockChannel),
    removeChannel: vi.fn(async () => {
      removeChannelCalls += 1;
      return 'ok' as const;
    }),
  };

  const harness: MockChannelHarness = {
    emitPostgresChange(row) {
      postgresCallback?.({ new: row });
    },
    emitPresenceSync(state) {
      presenceState = state;
      presenceSyncCallback?.();
    },
    emitStatus(status) {
      subscribeCallback?.(status);
    },
    trackCalls,
    get untrackCalled() {
      return untrackCalled;
    },
  };

  return {
    client: client as unknown as HearsaySupabaseClient,
    spies: client,
    harness,
    getRemoveChannelCalls: () => removeChannelCalls,
  };
}

describe('supabaseRoomApi', () => {
  it('fails fast with a readable error when URL or anon key are missing', () => {
    expect(() =>
      createSupabaseRoomApi({ url: '', anonKey: '' }),
    ).toThrow(/VITE_SUPABASE_URL/);
    expect(() =>
      createSupabaseRoomApi({ url: 'https://example.supabase.co', anonKey: '   ' }),
    ).toThrow(/VITE_SUPABASE_ANON_KEY/);
  });

  it('parses room rows and maps them to camelCase RoomState', () => {
    const row = makeRow({
      rev: 4,
      phase: 'scenario',
      edition_index: 2,
      joined_b: true,
      timer_status: 'paused',
      paused_remaining_ms: 120_000,
      pause_reason: 'manual',
    });

    const parsed = parseRoomRow(row);
    if (parsed === null) {
      expect.unreachable('Expected valid RoomRow');
    }
    expect(rowToRoomState(parsed)).toEqual({
      code: 'PLUM-42',
      rev: 4,
      phase: 'scenario',
      editionIndex: 2,
      scenarioIds: FIVE_IDS,
      joinedA: true,
      joinedB: true,
      readyA: false,
      readyB: false,
      timerStatus: 'paused',
      endsAt: null,
      pausedRemainingMs: 120_000,
      pauseReason: 'manual',
      expiresAt: row.expires_at,
    });

    expect(parseRoomRow({ code: 'PLUM-42', phase: 'bogus' })).toBeNull();
  });

  it('retries createRoom with a fresh code on unique violation (23505)', async () => {
    let attempts = 0;
    const { client, spies } = createMockSupabaseClient({
      async rpcImpl(fn, args) {
        expect(fn).toBe('create_room');
        attempts += 1;
        if (attempts === 1) {
          return {
            data: null,
            error: new PostgrestError({
              code: '23505',
              message: 'duplicate key value violates unique constraint "rooms_pkey"',
              details: '',
              hint: '',
            }),
          };
        }
        return {
          data: makeRow({ code: String(args?.p_code) }),
          error: null,
        };
      },
    });

    const randomValues = [0, 0, 0.5, 0.5];
    let idx = 0;
    const api = createSupabaseRoomApi({
      client,
      now: () => BASE_NOW,
      random: () => {
        const value = randomValues[idx] ?? 0.5;
        idx += 1;
        return value;
      },
    });

    const result = await api.createRoom(FIVE_IDS);
    expect(result.slot).toBe('a');
    expect(spies.rpc).toHaveBeenCalledTimes(2);
    expect(result.room.code).not.toBe('PLUM-10');
  });

  it('dispatches every RoomAction to the matching SQL RPC and parses serverNow', async () => {
    const calledRpcs: Array<{ fn: string; args: Record<string, unknown> | undefined }> = [];

    const { client } = createMockSupabaseClient({
      async rpcImpl(fn, args) {
        calledRpcs.push({ fn, args });
        if (fn === 'server_now') {
          return { data: new Date(BASE_NOW + 5_000).toISOString(), error: null };
        }
        return { data: makeRow({ rev: calledRpcs.length + 1 }), error: null };
      },
    });

    const api = createSupabaseRoomApi({ client, now: () => BASE_NOW });

    await api.joinRoom('plum 42');
    await api.dispatch('plum-42', { type: 'ready', slot: 'a', durationMs: 600_000 });
    await api.dispatch('PLUM-42', { type: 'pause', reason: 'manual' });
    await api.dispatch('PLUM-42', { type: 'resume' });
    await api.dispatch('PLUM-42', { type: 'addTime', seconds: 120 });
    await api.dispatch('PLUM-42', { type: 'reveal' });
    await api.dispatch('PLUM-42', { type: 'next' });
    const serverTime = await api.serverNow();

    expect(serverTime).toBe(BASE_NOW + 5_000);
    expect(calledRpcs).toEqual([
      { fn: 'join_room', args: { p_code: 'PLUM-42' } },
      {
        fn: 'set_ready',
        args: { p_code: 'PLUM-42', p_slot: 'a', p_duration_ms: 600_000 },
      },
      { fn: 'pause_room', args: { p_code: 'PLUM-42', p_reason: 'manual' } },
      { fn: 'resume_room', args: { p_code: 'PLUM-42' } },
      { fn: 'add_time', args: { p_code: 'PLUM-42', p_seconds: 120 } },
      { fn: 'reveal_room', args: { p_code: 'PLUM-42' } },
      { fn: 'next_edition', args: { p_code: 'PLUM-42' } },
      { fn: 'server_now', args: undefined },
    ]);
  });

  it('handles getRoom null, valid, and expired cases', async () => {
    let rowToReturn: RoomRow | null = null;
    const { client } = createMockSupabaseClient({
      selectRow: async () => ({ data: rowToReturn, error: null }),
    });

    const api = createSupabaseRoomApi({ client, now: () => BASE_NOW });
    expect(await api.getRoom('PLUM-42')).toBeNull();

    rowToReturn = makeRow();
    expect((await api.getRoom('PLUM-42'))?.code).toBe('PLUM-42');

    rowToReturn = makeRow({
      expires_at: new Date(BASE_NOW - 1_000).toISOString(),
    });
    await expect(api.getRoom('PLUM-42')).rejects.toMatchObject({
      code: 'EXPIRED',
    });
  });

  it('subscribes to postgres_changes and presence, refetches on every SUBSCRIBED, and cleans up on unsubscribe', async () => {
    let fetchCount = 0;
    const { client, harness, getRemoveChannelCalls } = createMockSupabaseClient({
      selectRow: async () => {
        fetchCount += 1;
        return { data: makeRow({ rev: fetchCount + 1 }), error: null };
      },
    });

    const api = createSupabaseRoomApi({ client, now: () => BASE_NOW });
    const rooms: RoomState[] = [];
    const presence: boolean[] = [];
    const statuses: ConnectionStatus[] = [];

    const unsubscribe = api.subscribe('PLUM-42', 'a', {
      onRoom: (room) => rooms.push(room),
      onPartnerPresence: (online) => presence.push(online),
      onStatus: (status) => statuses.push(status),
    });

    expect(statuses).toEqual(['connecting']);

    // Initial SUBSCRIBED triggers track + room refetch
    harness.emitStatus('SUBSCRIBED');
    await Promise.resolve();
    await Promise.resolve();
    expect(statuses).toEqual(['connecting', 'connected']);
    expect(harness.trackCalls).toHaveLength(1);
    expect(fetchCount).toBe(1);
    expect(rooms.map((r) => r.rev)).toEqual([2]);

    // Presence sync detects slot 'b' joining and leaving
    harness.emitPresenceSync({ a: [{ presence_ref: '1' }], b: [{ presence_ref: '2' }] });
    harness.emitPresenceSync({ a: [{ presence_ref: '1' }] });
    expect(presence).toEqual([true, false]);

    // Postgres change delivers updated row
    harness.emitPostgresChange(makeRow({ rev: 5, phase: 'intro', joined_b: true }));
    expect(rooms.map((r) => r.rev)).toEqual([2, 5]);

    // Reconnect (TIMED_OUT -> SUBSCRIBED) refetches room again
    harness.emitStatus('TIMED_OUT');
    harness.emitStatus('SUBSCRIBED');
    await Promise.resolve();
    await Promise.resolve();
    expect(statuses).toEqual(['connecting', 'connected', 'reconnecting', 'connected']);
    expect(fetchCount).toBe(2);

    // Unsubscribe cleans up and blocks late callbacks
    unsubscribe();
    expect(harness.untrackCalled).toBe(true);
    expect(getRemoveChannelCalls()).toBe(1);

    harness.emitPostgresChange(makeRow({ rev: 99 }));
    harness.emitStatus('CHANNEL_ERROR');
    expect(rooms.at(-1)?.rev).not.toBe(99);
    expect(statuses).toEqual(['connecting', 'connected', 'reconnecting', 'connected']);
  });

  it('maps database errors, realtime statuses, and presence helpers accurately', () => {
    expect(mapSupabaseError({ message: 'NOT_FOUND' })).toBeInstanceOf(RoomError);
    expect(mapSupabaseError({ message: 'NOT_FOUND' }).code).toBe('NOT_FOUND');
    expect(mapSupabaseError({ message: 'ROOM_FULL' }).code).toBe('ROOM_FULL');
    expect(mapSupabaseError({ message: 'EXPIRED' }).code).toBe('EXPIRED');
    expect(mapSupabaseError({ message: 'INVALID_ACTION' }).code).toBe('INVALID_ACTION');
    expect(mapSupabaseError(new TypeError('Failed to fetch')).code).toBe('NETWORK');
    expect(mapSupabaseError({ message: 'weird db glitch' }).code).toBe('UNKNOWN');

    expect(
      isUniqueViolationError({
        code: '23505',
        message: 'duplicate key',
      }),
    ).toBe(true);
    expect(isUniqueViolationError(null)).toBe(false);

    expect(mapRealtimeStatus('SUBSCRIBED')).toBe('connected');
    expect(mapRealtimeStatus('TIMED_OUT')).toBe('reconnecting');
    expect(mapRealtimeStatus('CLOSED')).toBe('reconnecting');
    expect(mapRealtimeStatus('CHANNEL_ERROR')).toBe('error');

    expect(hasPresenceForSlot({ b: [{ presence_ref: '1' }] }, 'b')).toBe(true);
    expect(hasPresenceForSlot({ b: [] }, 'b')).toBe(false);
    expect(hasPresenceForSlot({}, 'b')).toBe(false);
  });

  it('keeps 0001_rooms.sql schema, policies, functions, and clamps aligned with the domain contract', () => {
    const sql = migrationSql;

    // Table, constraints, RLS, and publication
    expect(sql).toMatch(/create table if not exists public\.rooms/i);
    expect(sql).toMatch(/array_length\(scenario_ids,\s*1\)\s*=\s*5/i);
    expect(sql).toMatch(/enable row level security/i);
    expect(sql).toMatch(/for select\s+to anon, authenticated/i);
    expect(sql).toMatch(/alter publication supabase_realtime add table public\.rooms/i);

    // All required SECURITY DEFINER functions with SET search_path = public
    const expectedFunctions = [
      'create_room',
      'join_room',
      'set_ready',
      'reveal_room',
      'next_edition',
      'pause_room',
      'resume_room',
      'add_time',
      'server_now',
    ];

    for (const fnName of expectedFunctions) {
      expect(sql).toMatch(new RegExp(`create or replace function public\\.${fnName}\\(`, 'i'));
      expect(sql).toMatch(new RegExp(`grant execute on function public\\.${fnName}\\(`, 'i'));
    }

    expect(sql.match(/security definer/gi)?.length).toBe(expectedFunctions.length);
    expect(sql.match(/set search_path = public/gi)?.length).toBe(expectedFunctions.length);

    // Row locking, clamps, TTL refresh, lazy cleanup, and domain errors
    expect(sql).toMatch(/delete from public\.rooms\s+where expires_at <= now\(\)/i);
    expect(sql).toMatch(/for update/i);
    expect(sql).toMatch(/least\(1800000,\s*greatest\(60000/i);
    expect(sql).toMatch(/least\(600,\s*greatest\(1/i);
    expect(sql).toMatch(/now\(\) \+ interval '12 hours'/i);
    expect(sql).toMatch(/raise exception 'NOT_FOUND'/i);
    expect(sql).toMatch(/raise exception 'ROOM_FULL'/i);
    expect(sql).toMatch(/raise exception 'EXPIRED'/i);
    expect(sql).toMatch(/raise exception 'INVALID_ACTION'/i);
  });
});
