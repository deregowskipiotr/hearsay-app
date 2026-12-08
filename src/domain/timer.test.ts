import { describe, expect, it } from 'vitest';

import { applyAction, createRoomState, joinRoomState } from '@/domain/roomMachine';
import { formatClock, remainingMs } from '@/domain/timer';

const BASE_NOW = Date.UTC(2026, 5, 1, 18, 0, 0);

function makeRunningRoom() {
  let room = createRoomState('PLUM-42', ['s-1', 's-2'], BASE_NOW);
  room = joinRoomState(room, BASE_NOW + 1_000);
  room = applyAction(room, { type: 'ready', slot: 'a', durationMs: 600_000 }, BASE_NOW + 2_000);
  room = applyAction(room, { type: 'ready', slot: 'b', durationMs: 600_000 }, BASE_NOW + 3_000);
  room = applyAction(room, { type: 'ready', slot: 'a', durationMs: 600_000 }, BASE_NOW + 4_000);
  room = applyAction(room, { type: 'ready', slot: 'b', durationMs: 600_000 }, BASE_NOW + 5_000);
  return room;
}

describe('timer', () => {
  it('computes remainingMs for idle, running, and paused states without going negative', () => {
    const idleRoom = createRoomState('PLUM-42', ['s-1'], BASE_NOW);
    expect(remainingMs(idleRoom, BASE_NOW)).toBeNull();

    const runningRoom = makeRunningRoom();
    const startMs = BASE_NOW + 5_000;
    expect(remainingMs(runningRoom, startMs)).toBe(600_000);
    expect(remainingMs(runningRoom, startMs + 150_000)).toBe(450_000);
    expect(remainingMs(runningRoom, startMs + 600_000)).toBe(0);
    expect(remainingMs(runningRoom, startMs + 900_000)).toBe(0);

    const pausedRoom = applyAction(
      runningRoom,
      { type: 'pause', reason: 'manual' },
      startMs + 200_000,
    );
    expect(remainingMs(pausedRoom, startMs + 500_000)).toBe(400_000);
  });

  it('formats milliseconds as m:ss using ceiling seconds and clamping negatives to 0:00', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(-5_000)).toBe('0:00');
    expect(formatClock(Number.NaN)).toBe('0:00');
    expect(formatClock(1)).toBe('0:01');
    expect(formatClock(999)).toBe('0:01');
    expect(formatClock(1_000)).toBe('0:01');
    expect(formatClock(59_000)).toBe('0:59');
    expect(formatClock(59_001)).toBe('1:00');
    expect(formatClock(60_000)).toBe('1:00');
    expect(formatClock(600_000)).toBe('10:00');
    expect(formatClock(605_000)).toBe('10:05');
  });
});
