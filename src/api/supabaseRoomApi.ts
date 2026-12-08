import {
  createClient,
  type PostgrestError,
  type REALTIME_SUBSCRIBE_STATES,
  type RealtimeChannel,
  type RealtimePresenceState,
  type SupabaseClient,
} from '@supabase/supabase-js';

import type {
  ConnectionStatus,
  RoomApi,
  RoomSubscriptionHandlers,
  Unsubscribe,
} from '@/api/roomApi';
import { generateRoomCode, normalizeCode } from '@/domain/codes';
import { RoomError } from '@/domain/roomMachine';
import type {
  AppErrorCode,
  PauseReason,
  Phase,
  RoomAction,
  RoomState,
  Slot,
  TimerStatus,
} from '@/domain/types';

const MAX_CODE_GENERATION_ATTEMPTS = 16;

export type RoomRow = {
  code: string;
  rev: number;
  phase: Phase;
  edition_index: number;
  scenario_ids: string[];
  joined_a: boolean;
  joined_b: boolean;
  ready_a: boolean;
  ready_b: boolean;
  timer_status: TimerStatus;
  ends_at: string | null;
  paused_remaining_ms: number | null;
  pause_reason: PauseReason | null;
  expires_at: string;
  created_at?: string;
};

export type HearsayDatabase = {
  public: {
    Tables: {
      rooms: {
        Row: RoomRow;
        Insert: Partial<RoomRow> & Pick<RoomRow, 'code' | 'scenario_ids' | 'expires_at'>;
        Update: Partial<RoomRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_room: {
        Args: { p_code: string; p_scenario_ids: string[] };
        Returns: RoomRow;
      };
      join_room: {
        Args: { p_code: string };
        Returns: RoomRow;
      };
      set_ready: {
        Args: { p_code: string; p_slot: string; p_duration_ms: number };
        Returns: RoomRow;
      };
      reveal_room: {
        Args: { p_code: string };
        Returns: RoomRow;
      };
      next_edition: {
        Args: { p_code: string };
        Returns: RoomRow;
      };
      pause_room: {
        Args: { p_code: string; p_reason: string };
        Returns: RoomRow;
      };
      resume_room: {
        Args: { p_code: string };
        Returns: RoomRow;
      };
      add_time: {
        Args: { p_code: string; p_seconds: number };
        Returns: RoomRow;
      };
      server_now: {
        Args: Record<string, never>;
        Returns: string;
      };
    };
  };
};

export type HearsaySupabaseClient = SupabaseClient<HearsayDatabase>;

export interface SupabaseRoomApiOptions {
  client?: HearsaySupabaseClient;
  url?: string;
  anonKey?: string;
  now?: () => number;
  random?: () => number;
}

function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

const VALID_PHASES: ReadonlySet<string> = new Set<Phase>([
  'lobby',
  'intro',
  'scenario',
  'reveal',
  'closing',
]);

const VALID_TIMER_STATUSES: ReadonlySet<string> = new Set<TimerStatus>([
  'idle',
  'running',
  'paused',
]);

const VALID_PAUSE_REASONS: ReadonlySet<string> = new Set<PauseReason>([
  'manual',
  'disconnect',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function parseRoomRow(value: unknown): RoomRow | null {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.code !== 'string' ||
    typeof value.rev !== 'number' ||
    typeof value.phase !== 'string' ||
    !VALID_PHASES.has(value.phase) ||
    typeof value.edition_index !== 'number' ||
    !Array.isArray(value.scenario_ids) ||
    !value.scenario_ids.every((id) => typeof id === 'string') ||
    typeof value.joined_a !== 'boolean' ||
    typeof value.joined_b !== 'boolean' ||
    typeof value.ready_a !== 'boolean' ||
    typeof value.ready_b !== 'boolean' ||
    typeof value.timer_status !== 'string' ||
    !VALID_TIMER_STATUSES.has(value.timer_status) ||
    (value.ends_at !== null && typeof value.ends_at !== 'string') ||
    (value.paused_remaining_ms !== null &&
      typeof value.paused_remaining_ms !== 'number') ||
    (value.pause_reason !== null &&
      (typeof value.pause_reason !== 'string' ||
        !VALID_PAUSE_REASONS.has(value.pause_reason))) ||
    typeof value.expires_at !== 'string'
  ) {
    return null;
  }

  return {
    code: value.code,
    rev: value.rev,
    phase: value.phase as Phase,
    edition_index: value.edition_index,
    scenario_ids: value.scenario_ids,
    joined_a: value.joined_a,
    joined_b: value.joined_b,
    ready_a: value.ready_a,
    ready_b: value.ready_b,
    timer_status: value.timer_status as TimerStatus,
    ends_at: value.ends_at,
    paused_remaining_ms: value.paused_remaining_ms,
    pause_reason: value.pause_reason as PauseReason | null,
    expires_at: value.expires_at,
  };
}

export function rowToRoomState(row: RoomRow): RoomState {
  return {
    code: row.code,
    rev: row.rev,
    phase: row.phase,
    editionIndex: row.edition_index,
    scenarioIds: [...row.scenario_ids],
    joinedA: row.joined_a,
    joinedB: row.joined_b,
    readyA: row.ready_a,
    readyB: row.ready_b,
    timerStatus: row.timer_status,
    endsAt: row.ends_at,
    pausedRemainingMs: row.paused_remaining_ms,
    pauseReason: row.pause_reason,
    expiresAt: row.expires_at,
  };
}

export function isUniqueViolationError(
  error: Pick<PostgrestError, 'code' | 'message'> | null,
): boolean {
  if (error === null) {
    return false;
  }
  return error.code === '23505' || /duplicate key/i.test(error.message);
}

const KNOWN_DB_ERROR_CODES: readonly AppErrorCode[] = [
  'NOT_FOUND',
  'ROOM_FULL',
  'EXPIRED',
  'INVALID_ACTION',
];

export function mapSupabaseError(error: unknown): RoomError {
  if (error instanceof RoomError) {
    return error;
  }

  if (isRecord(error)) {
    const message = typeof error.message === 'string' ? error.message : '';
    const details = typeof error.details === 'string' ? error.details : '';
    const combined = `${message} ${details}`;

    for (const code of KNOWN_DB_ERROR_CODES) {
      if (combined.includes(code)) {
        return new RoomError(code, message || code);
      }
    }

    if (/fetch|network|offline|timeout|failed to fetch|connection/i.test(combined)) {
      return new RoomError('NETWORK', message || 'Network error.');
    }

    return new RoomError('UNKNOWN', message || 'Unexpected database error.');
  }

  if (error instanceof TypeError) {
    return new RoomError('NETWORK', error.message);
  }

  if (error instanceof Error) {
    if (/fetch|network|offline|timeout|connection/i.test(error.message)) {
      return new RoomError('NETWORK', error.message);
    }
    return new RoomError('UNKNOWN', error.message);
  }

  return new RoomError('UNKNOWN', 'Unexpected database error.');
}

export function mapRealtimeStatus(
  status: `${REALTIME_SUBSCRIBE_STATES}`,
): ConnectionStatus {
  switch (status) {
    case 'SUBSCRIBED':
      return 'connected';
    case 'TIMED_OUT':
    case 'CLOSED':
      return 'reconnecting';
    case 'CHANNEL_ERROR':
      return 'error';
    default:
      return assertNever(status);
  }
}

export function hasPresenceForSlot(
  state: RealtimePresenceState<Record<string, unknown>>,
  slot: Slot,
): boolean {
  const entries = state[slot];
  return Array.isArray(entries) && entries.length > 0;
}

function unwrapRoomRow(data: unknown, error: PostgrestError | null): RoomState {
  if (error !== null) {
    throw mapSupabaseError(error);
  }
  const parsed = parseRoomRow(data);
  if (parsed === null) {
    throw new RoomError('UNKNOWN', 'Received malformed room payload from Supabase.');
  }
  return rowToRoomState(parsed);
}

function createConfiguredClient(options: SupabaseRoomApiOptions): HearsaySupabaseClient {
  if (options.client) {
    return options.client;
  }

  const url = options.url ?? import.meta.env.VITE_SUPABASE_URL;
  const anonKey = options.anonKey ?? import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !url.trim() || !anonKey || !anonKey.trim()) {
    throw new Error(
      'Missing Supabase configuration: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local (or set VITE_ROOM_BACKEND=local).',
    );
  }

  return createClient<HearsayDatabase>(url.trim(), anonKey.trim(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createSupabaseRoomApi(
  options: SupabaseRoomApiOptions = {},
): RoomApi {
  const client = createConfiguredClient(options);
  const now = options.now ?? (() => Date.now());
  const random = options.random ?? Math.random;

  async function fetchRoom(code: string): Promise<RoomState | null> {
    const normalized = normalizeCode(code);
    const { data, error } = await client
      .from('rooms')
      .select('*')
      .eq('code', normalized)
      .maybeSingle();

    if (error !== null) {
      throw mapSupabaseError(error);
    }

    if (data === null) {
      return null;
    }

    const parsed = parseRoomRow(data);
    if (parsed === null) {
      throw new RoomError('UNKNOWN', 'Received malformed room row from Supabase.');
    }

    const room = rowToRoomState(parsed);
    const expiresAtMs = Date.parse(room.expiresAt);
    if (Number.isNaN(expiresAtMs) || now() >= expiresAtMs) {
      throw new RoomError('EXPIRED', `Room "${normalized}" has expired.`);
    }

    return room;
  }

  return {
    async createRoom(scenarioIds: string[]): Promise<{ room: RoomState; slot: 'a' }> {
      let lastError: PostgrestError | null = null;

      for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt += 1) {
        const code = generateRoomCode(random);
        const { data, error } = await client.rpc('create_room', {
          p_code: code,
          p_scenario_ids: scenarioIds,
        });

        if (error !== null) {
          if (isUniqueViolationError(error)) {
            lastError = error;
            continue;
          }
          throw mapSupabaseError(error);
        }

        return {
          room: unwrapRoomRow(data, null),
          slot: 'a',
        };
      }

      throw mapSupabaseError(
        lastError ?? new Error('Could not allocate a unique room code.'),
      );
    },

    async joinRoom(code: string): Promise<{ room: RoomState; slot: 'b' }> {
      const normalized = normalizeCode(code);
      const { data, error } = await client.rpc('join_room', {
        p_code: normalized,
      });

      return {
        room: unwrapRoomRow(data, error),
        slot: 'b',
      };
    },

    async getRoom(code: string): Promise<RoomState | null> {
      return fetchRoom(code);
    },

    async dispatch(code: string, action: RoomAction): Promise<RoomState> {
      const normalized = normalizeCode(code);

      switch (action.type) {
        case 'ready': {
          const { data, error } = await client.rpc('set_ready', {
            p_code: normalized,
            p_slot: action.slot,
            p_duration_ms: Math.round(action.durationMs),
          });
          return unwrapRoomRow(data, error);
        }

        case 'reveal': {
          const { data, error } = await client.rpc('reveal_room', {
            p_code: normalized,
          });
          return unwrapRoomRow(data, error);
        }

        case 'next': {
          const { data, error } = await client.rpc('next_edition', {
            p_code: normalized,
          });
          return unwrapRoomRow(data, error);
        }

        case 'pause': {
          const { data, error } = await client.rpc('pause_room', {
            p_code: normalized,
            p_reason: action.reason,
          });
          return unwrapRoomRow(data, error);
        }

        case 'resume': {
          const { data, error } = await client.rpc('resume_room', {
            p_code: normalized,
          });
          return unwrapRoomRow(data, error);
        }

        case 'addTime': {
          const { data, error } = await client.rpc('add_time', {
            p_code: normalized,
            p_seconds: Math.round(action.seconds),
          });
          return unwrapRoomRow(data, error);
        }

        default:
          return assertNever(action);
      }
    },

    subscribe(
      code: string,
      slot: Slot,
      handlers: RoomSubscriptionHandlers,
    ): Unsubscribe {
      const normalized = normalizeCode(code);
      const partnerSlot: Slot = slot === 'a' ? 'b' : 'a';
      let active = true;
      let lastPartnerOnline: boolean | null = null;

      handlers.onStatus('connecting');

      const channel: RealtimeChannel = client.channel(`room:${normalized}`, {
        config: {
          presence: {
            key: slot,
            enabled: true,
          },
        },
      });

      const emitPresence = (): void => {
        if (!active) {
          return;
        }
        const presenceState = channel.presenceState<Record<string, unknown>>();
        const online = hasPresenceForSlot(presenceState, partnerSlot);
        if (lastPartnerOnline !== online) {
          lastPartnerOnline = online;
          handlers.onPartnerPresence(online);
        }
      };

      channel
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'rooms',
            filter: `code=eq.${normalized}`,
          },
          (payload) => {
            if (!active) {
              return;
            }
            const parsed = parseRoomRow(payload.new);
            if (parsed !== null) {
              handlers.onRoom(rowToRoomState(parsed));
            }
          },
        )
        .on('presence', { event: 'sync' }, () => {
          emitPresence();
        })
        .subscribe((status) => {
          if (!active) {
            return;
          }

          handlers.onStatus(mapRealtimeStatus(status));

          if (status === 'SUBSCRIBED') {
            void channel.track({
              slot,
              online_at: new Date(now()).toISOString(),
            });

            void fetchRoom(normalized)
              .then((freshRoom) => {
                if (active && freshRoom !== null) {
                  handlers.onRoom(freshRoom);
                }
              })
              .catch(() => {
                // Transient refetch errors will be recovered on the next event or reconnect.
              });
          }
        });

      return () => {
        if (!active) {
          return;
        }
        active = false;
        void channel.untrack().catch(() => {
          // Ignore untrack failures if the socket is already closed.
        });
        void client.removeChannel(channel);
      };
    },

    async serverNow(): Promise<number> {
      const { data, error } = await client.rpc('server_now');
      if (error !== null) {
        throw mapSupabaseError(error);
      }

      if (typeof data === 'number' && Number.isFinite(data)) {
        return data;
      }

      if (typeof data === 'string') {
        const parsedMs = Date.parse(data);
        if (!Number.isNaN(parsedMs)) {
          return parsedMs;
        }
      }

      throw new RoomError('UNKNOWN', 'Received invalid timestamp from server_now.');
    },
  };
}
