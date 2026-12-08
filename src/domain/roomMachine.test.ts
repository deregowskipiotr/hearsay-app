import { describe, expect, it } from 'vitest';

import {
  ROOM_TTL_MS,
  RoomError,
  applyAction,
  createRoomState,
  joinRoomState,
} from '@/domain/roomMachine';
import type { RoomState } from '@/domain/types';

const FIVE_IDS = ['s-1', 's-2', 's-3', 's-4', 's-5'];
const BASE_NOW = Date.UTC(2026, 5, 1, 18, 0, 0);
const TEN_MINUTES_MS = 600_000;

function makeIntroRoom(now = BASE_NOW): RoomState {
  const lobby = createRoomState('PLUM-42', FIVE_IDS, now);
  return joinRoomState(lobby, now + 1_000);
}

function makeReadingRoom(now = BASE_NOW): RoomState {
  const intro = makeIntroRoom(now);
  const readyA = applyAction(
    intro,
    { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
    now + 2_000,
  );
  return applyAction(
    readyA,
    { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS },
    now + 3_000,
  );
}

function makeRunningRoom(now = BASE_NOW): RoomState {
  const reading = makeReadingRoom(now);
  const readyA = applyAction(
    reading,
    { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
    now + 4_000,
  );
  return applyAction(
    readyA,
    { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS },
    now + 5_000,
  );
}

describe('roomMachine', () => {
  it('runs the full happy path across 5 editions from create to closing', () => {
    let now = BASE_NOW;
    let room = createRoomState('PLUM-42', FIVE_IDS, now);

    expect(room.code).toBe('PLUM-42');
    expect(room.phase).toBe('lobby');
    expect(room.joinedA).toBe(true);
    expect(room.joinedB).toBe(false);
    expect(room.readyA).toBe(false);
    expect(room.readyB).toBe(false);
    expect(room.timerStatus).toBe('idle');
    expect(room.editionIndex).toBe(0);
    expect(room.rev).toBe(1);
    expect(room.expiresAt).toBe(new Date(now + ROOM_TTL_MS).toISOString());

    now += 1_000;
    room = joinRoomState(room, now);
    expect(room.phase).toBe('intro');
    expect(room.joinedB).toBe(true);
    expect(room.rev).toBe(2);

    now += 1_000;
    room = applyAction(room, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, now);
    expect(room.phase).toBe('intro');
    expect(room.readyA).toBe(true);
    expect(room.readyB).toBe(false);
    expect(room.rev).toBe(3);

    now += 1_000;
    room = applyAction(room, { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS }, now);
    expect(room.phase).toBe('scenario');
    expect(room.editionIndex).toBe(0);
    expect(room.timerStatus).toBe('idle');
    expect(room.readyA).toBe(false);
    expect(room.readyB).toBe(false);
    expect(room.rev).toBe(4);

    for (let edition = 0; edition < FIVE_IDS.length; edition += 1) {
      expect(room.phase).toBe('scenario');
      expect(room.editionIndex).toBe(edition);
      expect(room.timerStatus).toBe('idle');

      now += 1_000;
      room = applyAction(room, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, now);
      expect(room.readyA).toBe(true);
      expect(room.timerStatus).toBe('idle');

      now += 1_000;
      room = applyAction(room, { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS }, now);
      expect(room.timerStatus).toBe('running');
      expect(room.readyA).toBe(false);
      expect(room.readyB).toBe(false);
      expect(room.endsAt).toBe(new Date(now + TEN_MINUTES_MS).toISOString());

      now += 30_000;
      room = applyAction(room, { type: 'reveal' }, now);
      expect(room.phase).toBe('reveal');
      expect(room.timerStatus).toBe('idle');
      expect(room.endsAt).toBeNull();
      expect(room.pausedRemainingMs).toBeNull();
      expect(room.pauseReason).toBeNull();

      now += 10_000;
      room = applyAction(room, { type: 'next' }, now);
    }

    expect(room.phase).toBe('closing');
    expect(room.editionIndex).toBe(4);
    expect(room.timerStatus).toBe('idle');
    expect(room.expiresAt).toBe(new Date(now + ROOM_TTL_MS).toISOString());
  });

  it('produces identical state regardless of both-ready order in intro and reading', () => {
    const intro = makeIntroRoom();
    const t1 = BASE_NOW + 10_000;
    const t2 = BASE_NOW + 12_000;

    const abIntro = applyAction(
      applyAction(intro, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, t1),
      { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS },
      t2,
    );
    const baIntro = applyAction(
      applyAction(intro, { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS }, t1),
      { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
      t2,
    );
    expect(abIntro).toEqual(baIntro);

    const t3 = BASE_NOW + 20_000;
    const t4 = BASE_NOW + 25_000;
    const abRead = applyAction(
      applyAction(abIntro, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, t3),
      { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS },
      t4,
    );
    const baRead = applyAction(
      applyAction(abIntro, { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS }, t3),
      { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
      t4,
    );
    expect(abRead).toEqual(baRead);
  });

  it('is idempotent on repeated ready, repeated reveal, and blocked next without incrementing rev', () => {
    const intro = makeIntroRoom();
    const readyOnce = applyAction(
      intro,
      { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
      BASE_NOW + 2_000,
    );
    const readyTwice = applyAction(
      readyOnce,
      { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
      BASE_NOW + 3_000,
    );
    expect(readyTwice).toBe(readyOnce);
    expect(readyTwice.rev).toBe(readyOnce.rev);

    const reading = makeReadingRoom();
    const readReadyOnce = applyAction(
      reading,
      { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS },
      BASE_NOW + 5_000,
    );
    const readReadyTwice = applyAction(
      readReadyOnce,
      { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS },
      BASE_NOW + 6_000,
    );
    expect(readReadyTwice).toBe(readReadyOnce);

    const running = makeRunningRoom();
    const revealed = applyAction(running, { type: 'reveal' }, BASE_NOW + 10_000);
    const revealedAgain = applyAction(revealed, { type: 'reveal' }, BASE_NOW + 11_000);
    expect(revealedAgain).toBe(revealed);

    // Move to closing and confirm repeated next is a no-op
    let cursor = createRoomState('PLUM-42', ['only-one'], BASE_NOW);
    cursor = joinRoomState(cursor, BASE_NOW + 1_000);
    cursor = applyAction(cursor, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, BASE_NOW + 2_000);
    cursor = applyAction(cursor, { type: 'ready', slot: 'b', durationMs: TEN_MINUTES_MS }, BASE_NOW + 3_000);
    const closing = applyAction(cursor, { type: 'next' }, BASE_NOW + 4_000);
    expect(closing.phase).toBe('closing');
    const closingAgain = applyAction(closing, { type: 'next' }, BASE_NOW + 5_000);
    expect(closingAgain).toBe(closing);
    expect(closingAgain.rev).toBe(closing.rev);
  });

  it('enforces every phase guard by returning the exact same object reference', () => {
    const lobby = createRoomState('PLUM-42', FIVE_IDS, BASE_NOW);
    const t = BASE_NOW + 1_000;
    expect(applyAction(lobby, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, t)).toBe(lobby);
    expect(applyAction(lobby, { type: 'pause', reason: 'manual' }, t)).toBe(lobby);
    expect(applyAction(lobby, { type: 'resume' }, t)).toBe(lobby);
    expect(applyAction(lobby, { type: 'addTime', seconds: 60 }, t)).toBe(lobby);
    expect(applyAction(lobby, { type: 'reveal' }, t)).toBe(lobby);
    expect(applyAction(lobby, { type: 'next' }, t)).toBe(lobby);

    const intro = makeIntroRoom();
    expect(applyAction(intro, { type: 'pause', reason: 'manual' }, t + 2_000)).toBe(intro);
    expect(applyAction(intro, { type: 'resume' }, t + 2_000)).toBe(intro);
    expect(applyAction(intro, { type: 'addTime', seconds: 60 }, t + 2_000)).toBe(intro);
    expect(applyAction(intro, { type: 'reveal' }, t + 2_000)).toBe(intro);
    expect(applyAction(intro, { type: 'next' }, t + 2_000)).toBe(intro);

    const reading = makeReadingRoom();
    expect(applyAction(reading, { type: 'pause', reason: 'manual' }, t + 5_000)).toBe(reading);
    expect(applyAction(reading, { type: 'resume' }, t + 5_000)).toBe(reading);
    expect(applyAction(reading, { type: 'addTime', seconds: 60 }, t + 5_000)).toBe(reading);
    expect(applyAction(reading, { type: 'reveal' }, t + 5_000)).toBe(reading);

    const running = makeRunningRoom();
    expect(applyAction(running, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, t + 6_000)).toBe(running);
    expect(applyAction(running, { type: 'resume' }, t + 6_000)).toBe(running);

    const paused = applyAction(running, { type: 'pause', reason: 'manual' }, t + 7_000);
    expect(applyAction(paused, { type: 'pause', reason: 'disconnect' }, t + 8_000)).toBe(paused);
    expect(applyAction(paused, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, t + 8_000)).toBe(paused);

    const revealed = applyAction(paused, { type: 'reveal' }, t + 9_000);
    expect(revealed.phase).toBe('reveal');
    expect(applyAction(revealed, { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS }, t + 10_000)).toBe(revealed);
    expect(applyAction(revealed, { type: 'pause', reason: 'manual' }, t + 10_000)).toBe(revealed);
    expect(applyAction(revealed, { type: 'resume' }, t + 10_000)).toBe(revealed);
    expect(applyAction(revealed, { type: 'addTime', seconds: 60 }, t + 10_000)).toBe(revealed);
  });

  it('handles pause, resume, addTime math, clamping, and pause at zero', () => {
    const running = makeRunningRoom(BASE_NOW);
    const startedAt = BASE_NOW + 5_000;
    expect(running.endsAt).toBe(new Date(startedAt + TEN_MINUTES_MS).toISOString());

    // Pause after 90 seconds
    const pauseAt = startedAt + 90_000;
    const paused = applyAction(running, { type: 'pause', reason: 'manual' }, pauseAt);
    expect(paused.timerStatus).toBe('paused');
    expect(paused.pausedRemainingMs).toBe(510_000);
    expect(paused.endsAt).toBeNull();
    expect(paused.pauseReason).toBe('manual');

    // Add 120 seconds while paused
    const addedWhilePaused = applyAction(
      paused,
      { type: 'addTime', seconds: 120 },
      pauseAt + 5_000,
    );
    expect(addedWhilePaused.pausedRemainingMs).toBe(630_000);

    // Clamp addTime below 1s and above 600s
    const clampedLow = applyAction(
      addedWhilePaused,
      { type: 'addTime', seconds: -20 },
      pauseAt + 6_000,
    );
    expect(clampedLow.pausedRemainingMs).toBe(631_000);

    const clampedHigh = applyAction(
      clampedLow,
      { type: 'addTime', seconds: 1_500 },
      pauseAt + 7_000,
    );
    expect(clampedHigh.pausedRemainingMs).toBe(1_231_000);

    // Non-finite addTime is a no-op
    expect(
      applyAction(clampedHigh, { type: 'addTime', seconds: Number.NaN }, pauseAt + 8_000),
    ).toBe(clampedHigh);

    // Resume recalculates endsAt from current now + pausedRemainingMs
    const resumeAt = pauseAt + 30_000;
    const resumed = applyAction(clampedHigh, { type: 'resume' }, resumeAt);
    expect(resumed.timerStatus).toBe('running');
    expect(resumed.pausedRemainingMs).toBeNull();
    expect(resumed.pauseReason).toBeNull();
    expect(resumed.endsAt).toBe(new Date(resumeAt + 1_231_000).toISOString());

    // Add time while running
    const addedWhileRunning = applyAction(
      resumed,
      { type: 'addTime', seconds: 60 },
      resumeAt + 1_000,
    );
    expect(addedWhileRunning.endsAt).toBe(new Date(resumeAt + 1_291_000).toISOString());

    // Pause at and past zero clamps pausedRemainingMs to 0
    const pastEnd = resumeAt + 2_000_000;
    const pausedAtZero = applyAction(
      addedWhileRunning,
      { type: 'pause', reason: 'disconnect' },
      pastEnd,
    );
    expect(pausedAtZero.timerStatus).toBe('paused');
    expect(pausedAtZero.pausedRemainingMs).toBe(0);
    expect(pausedAtZero.pauseReason).toBe('disconnect');

    // Add time while running past zero extends from now
    const extendedFromZero = applyAction(
      addedWhileRunning,
      { type: 'addTime', seconds: 120 },
      pastEnd,
    );
    expect(extendedFromZero.endsAt).toBe(new Date(pastEnd + 120_000).toISOString());
  });

  it('supports skip (next) from scenario reading and running states', () => {
    const reading = makeReadingRoom();
    const readingOneReady = applyAction(
      reading,
      { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
      BASE_NOW + 4_000,
    );
    const skippedFromReading = applyAction(
      readingOneReady,
      { type: 'next' },
      BASE_NOW + 5_000,
    );
    expect(skippedFromReading.phase).toBe('scenario');
    expect(skippedFromReading.editionIndex).toBe(1);
    expect(skippedFromReading.timerStatus).toBe('idle');
    expect(skippedFromReading.readyA).toBe(false);
    expect(skippedFromReading.readyB).toBe(false);

    const running = makeRunningRoom();
    const skippedFromRunning = applyAction(running, { type: 'next' }, BASE_NOW + 20_000);
    expect(skippedFromRunning.phase).toBe('scenario');
    expect(skippedFromRunning.editionIndex).toBe(1);
    expect(skippedFromRunning.timerStatus).toBe('idle');
    expect(skippedFromRunning.endsAt).toBeNull();
  });

  it('refreshes expiresAt on every successful transition and leaves it unchanged on no-ops', () => {
    const lobby = createRoomState('PLUM-42', FIVE_IDS, BASE_NOW);
    const noopTime = BASE_NOW + 60_000;
    const noopResult = applyAction(lobby, { type: 'reveal' }, noopTime);
    expect(noopResult.expiresAt).toBe(lobby.expiresAt);

    const joinTime = BASE_NOW + 120_000;
    const joined = joinRoomState(lobby, joinTime);
    expect(joined.expiresAt).toBe(new Date(joinTime + ROOM_TTL_MS).toISOString());
  });

  it('throws RoomError with ROOM_FULL when joining a full or already started room', () => {
    const intro = makeIntroRoom();
    expect(() => joinRoomState(intro, BASE_NOW + 5_000)).toThrow(RoomError);

    try {
      joinRoomState(intro, BASE_NOW + 5_000);
    } catch (error) {
      expect(error).toBeInstanceOf(RoomError);
      expect((error as RoomError).code).toBe('ROOM_FULL');
    }

    const malformedLobby: RoomState = {
      ...createRoomState('PLUM-42', FIVE_IDS, BASE_NOW),
      joinedB: true,
    };
    try {
      joinRoomState(malformedLobby, BASE_NOW + 1_000);
      expect.unreachable('Expected joinRoomState to throw ROOM_FULL');
    } catch (error) {
      expect(error).toBeInstanceOf(RoomError);
      expect((error as RoomError).code).toBe('ROOM_FULL');
    }
  });

  it('throws RoomError with EXPIRED on join and applyAction when room has expired', () => {
    const lobby = createRoomState('PLUM-42', FIVE_IDS, BASE_NOW);
    const expiredNow = BASE_NOW + ROOM_TTL_MS;

    try {
      joinRoomState(lobby, expiredNow);
      expect.unreachable('Expected joinRoomState to throw EXPIRED');
    } catch (error) {
      expect(error).toBeInstanceOf(RoomError);
      expect((error as RoomError).code).toBe('EXPIRED');
    }

    const intro = makeIntroRoom(BASE_NOW);
    try {
      applyAction(
        intro,
        { type: 'ready', slot: 'a', durationMs: TEN_MINUTES_MS },
        BASE_NOW + 1_000 + ROOM_TTL_MS,
      );
      expect.unreachable('Expected applyAction to throw EXPIRED');
    } catch (error) {
      expect(error).toBeInstanceOf(RoomError);
      expect((error as RoomError).code).toBe('EXPIRED');
    }
  });
});
