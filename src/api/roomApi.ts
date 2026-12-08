import type { RoomAction, RoomState, Slot } from '@/domain/types';

export type Unsubscribe = () => void;
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface RoomSubscriptionHandlers {
  onRoom(room: RoomState): void;
  onPartnerPresence(online: boolean): void;
  onStatus(status: ConnectionStatus): void;
}

export interface RoomApi {
  createRoom(scenarioIds: string[]): Promise<{ room: RoomState; slot: 'a' }>;
  joinRoom(code: string): Promise<{ room: RoomState; slot: 'b' }>;
  getRoom(code: string): Promise<RoomState | null>;
  dispatch(code: string, action: RoomAction): Promise<RoomState>;
  subscribe(
    code: string,
    slot: Slot,
    handlers: RoomSubscriptionHandlers,
  ): Unsubscribe;
  serverNow(): Promise<number>;
}
