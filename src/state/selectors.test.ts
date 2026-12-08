import { describe, expect, it } from 'vitest';

import { SCENARIOS } from '@/content/scenarios';
import { applyAction, createRoomState, joinRoomState } from '@/domain/roomMachine';
import {
  selectIAmReady,
  selectIsLastEdition,
  selectIsReading,
  selectMyBrief,
  selectMyRole,
  selectPartnerBrief,
  selectPartnerReady,
  selectScenario,
} from '@/state/selectors';

const BASE_NOW = Date.UTC(2026, 5, 1, 18, 0, 0);
const FIVE_IDS = SCENARIOS.slice(0, 5).map((scenario) => scenario.id);

describe('selectors', () => {
  it('returns null/false safely when no room or slot is loaded', () => {
    const empty = { room: null, slot: null };
    expect(selectMyRole(empty)).toBeNull();
    expect(selectScenario(empty)).toBeNull();
    expect(selectMyBrief(empty)).toBeNull();
    expect(selectPartnerBrief(empty)).toBeNull();
    expect(selectIAmReady(empty)).toBe(false);
    expect(selectPartnerReady(empty)).toBe(false);
    expect(selectIsReading(empty)).toBe(false);
    expect(selectIsLastEdition(empty)).toBe(false);
  });

  it('derives role, scenario, briefs, readiness, reading, and last edition accurately across editions', () => {
    let room = createRoomState('PLUM-42', FIVE_IDS, BASE_NOW);
    room = joinRoomState(room, BASE_NOW + 1_000);
    room = applyAction(room, { type: 'ready', slot: 'a', durationMs: 600_000 }, BASE_NOW + 2_000);

    // Intro with slot A ready, slot B not ready
    expect(selectIAmReady({ room, slot: 'a' })).toBe(true);
    expect(selectPartnerReady({ room, slot: 'a' })).toBe(false);
    expect(selectIAmReady({ room, slot: 'b' })).toBe(false);
    expect(selectPartnerReady({ room, slot: 'b' })).toBe(true);
    expect(selectIsReading({ room, slot: 'a' })).toBe(false);

    // Move into edition 0 reading
    room = applyAction(room, { type: 'ready', slot: 'b', durationMs: 600_000 }, BASE_NOW + 3_000);
    expect(selectIsReading({ room, slot: 'a' })).toBe(true);
    expect(selectIsLastEdition({ room, slot: 'a' })).toBe(false);

    const scenario0 = selectScenario({ room, slot: 'a' });
    expect(scenario0?.id).toBe(FIVE_IDS[0]);
    expect(selectMyRole({ room, slot: 'a' })).toBe('a');
    expect(selectMyRole({ room, slot: 'b' })).toBe('b');
    expect(selectMyBrief({ room, slot: 'a' })).toEqual(scenario0?.roles.a);
    expect(selectPartnerBrief({ room, slot: 'a' })).toEqual(scenario0?.roles.b);
    expect(selectMyBrief({ room, slot: 'b' })).toEqual(scenario0?.roles.b);
    expect(selectPartnerBrief({ room, slot: 'b' })).toEqual(scenario0?.roles.a);

    // Start timer -> no longer reading
    room = applyAction(room, { type: 'ready', slot: 'a', durationMs: 600_000 }, BASE_NOW + 4_000);
    room = applyAction(room, { type: 'ready', slot: 'b', durationMs: 600_000 }, BASE_NOW + 5_000);
    expect(selectIsReading({ room, slot: 'a' })).toBe(false);

    // Skip to edition 1 -> roles swap
    room = applyAction(room, { type: 'next' }, BASE_NOW + 6_000);
    const scenario1 = selectScenario({ room, slot: 'a' });
    expect(scenario1?.id).toBe(FIVE_IDS[1]);
    expect(selectMyRole({ room, slot: 'a' })).toBe('b');
    expect(selectMyRole({ room, slot: 'b' })).toBe('a');
    expect(selectMyBrief({ room, slot: 'a' })).toEqual(scenario1?.roles.b);
    expect(selectPartnerBrief({ room, slot: 'a' })).toEqual(scenario1?.roles.a);

    // Advance to last edition (index 4)
    room = applyAction(room, { type: 'next' }, BASE_NOW + 7_000);
    room = applyAction(room, { type: 'next' }, BASE_NOW + 8_000);
    room = applyAction(room, { type: 'next' }, BASE_NOW + 9_000);
    expect(room.editionIndex).toBe(4);
    expect(selectIsLastEdition({ room, slot: 'a' })).toBe(true);
  });
});
