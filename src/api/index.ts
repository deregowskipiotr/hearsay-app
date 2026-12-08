import { createLocalRoomApi } from '@/api/localRoomApi';
import type { RoomApi } from '@/api/roomApi';
import { createSupabaseRoomApi } from '@/api/supabaseRoomApi';

type RoomBackend = 'local' | 'supabase';

function assertNever(value: never): never {
  throw new Error(`Unsupported VITE_ROOM_BACKEND: ${String(value)}`);
}

function createRoomApiForBackend(backend: RoomBackend): RoomApi {
  switch (backend) {
    case 'local':
      return createLocalRoomApi();
    case 'supabase':
      return createSupabaseRoomApi();
    default:
      return assertNever(backend);
  }
}

const configuredBackend: RoomBackend =
  import.meta.env.VITE_ROOM_BACKEND ?? 'local';

export const roomApi: RoomApi = createRoomApiForBackend(configuredBackend);
