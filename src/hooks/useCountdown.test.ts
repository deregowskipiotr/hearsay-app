import { describe, expect, it } from 'vitest';

import { applyAction, createRoomState, joinRoomState } from '@/domain/roomMachine';
import {
  FINAL_MINUTE_MS,
  computeCountdown,
  msUntilNextSecondBoundary,
} from '@/hooks/useCountdown';

const BASE_NOW = Date.UTC(2026, 5, 1, 18, 0, 0);

function makeRunningRoom() {
  let room = createRoomState('PLUM-42', ['s-1'], BASE_NOW);
  room = joinRoomState(room, BASE_NOW + 1_000);
  room = applyAction(room, { type: 'ready', slot: 'a', durationMs: 600_000 }, BASE_NOW + 2_000);
  room = applyAction(room, { type: 'ready', slot: 'b', durationMs: 600_000 }, BASE_NOW + 3_000);
  room = applyAction(room, { type: 'ready', slot: 'a', durationMs: 600_000 }, BASE_NOW + 4_000);
  room = applyAction(room, { type: 'ready', slot: 'b', durationMs: 600_000 }, BASE_NOW + 5_000);
  return room;
}

describe('useCountdown pure helpers', () => {
  it('computes countdown with clock offset, finalMinute, and ended flags', () => {
    expect(computeCountdown(null, 0, BASE_NOW)).toEqual({
      remainingMs: null,
      ended: false,
      finalMinute: false,
    });

    const running = makeRunningRoom();
    const startMs = BASE_NOW + 5_000;

    // Client clock lags server by 2_000ms (offset = +2_000)
    expect(computeCountdown(running, 2_000, startMs + 10_000)).toEqual({
      remainingMs: 588_000,
      ended: false,
      finalMinute: false,
    });

    // Exactly at final minute threshold
    expect(
      computeCountdown(running, 0, startMs + 600_000 - FINAL_MINUTE_MS),
    ).toEqual({
      remainingMs: 60_000,
      ended: false,
      finalMinute: true,
    });

    // Ended
    expect(computeCountdown(running, 0, startMs + 605_000)).toEqual({
      remainingMs: 0,
      ended: true,
      finalMinute: true,
    });
  });

  it('aligns next tick delay to exact display-second boundaries', () => {
    expect(msUntilNextSecondBoundary(0)).toBe(0);
    expect(msUntilNextSecondBoundary(-100)).toBe(0);
    expect(msUntilNextSecondBoundary(59_340)).toBe(340);
    expect(msUntilNextSecondBoundary(59_000)).toBe(1_000);
    expect(msUntilNextSecondBoundary(1)).toBe(1);
  });
});
