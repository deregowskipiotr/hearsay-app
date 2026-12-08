export type Slot = 'a' | 'b';
export type Phase = 'lobby' | 'intro' | 'scenario' | 'reveal' | 'closing';
export type TimerStatus = 'idle' | 'running' | 'paused';
export type PauseReason = 'manual' | 'disconnect';

export interface RoomState {
  code: string;
  rev: number;
  phase: Phase;
  editionIndex: number;
  scenarioIds: string[];
  joinedA: boolean;
  joinedB: boolean;
  readyA: boolean;
  readyB: boolean;
  timerStatus: TimerStatus;
  endsAt: string | null;
  pausedRemainingMs: number | null;
  pauseReason: PauseReason | null;
  expiresAt: string;
}

export type RoomAction =
  | { type: 'ready'; slot: Slot; durationMs: number }
  | { type: 'reveal' }
  | { type: 'next' }
  | { type: 'pause'; reason: PauseReason }
  | { type: 'resume' }
  | { type: 'addTime'; seconds: number };

export type AppErrorCode =
  | 'NOT_FOUND'
  | 'ROOM_FULL'
  | 'EXPIRED'
  | 'INVALID_ACTION'
  | 'NETWORK'
  | 'UNKNOWN';

export interface ScenarioRole {
  secret: string;
  goal: string;
}

export interface Scenario {
  id: string;
  headline: string;
  image: {
    src: string;
    alt: string;
    brief: string;
  };
  roles: {
    a: ScenarioRole;
    b: ScenarioRole;
  };
  punchline: string;
  durationSeconds: number;
}
