import { getScenario } from '@/content/scenarios';
import { roleFor } from '@/domain/roles';
import type { Scenario, ScenarioRole, Slot } from '@/domain/types';
import type { RoomStoreState } from '@/state/roomStore';

export type RoomSelectorState = Pick<RoomStoreState, 'room' | 'slot'>;

export function selectMyRole(state: RoomSelectorState): Slot | null {
  if (state.room === null || state.slot === null) {
    return null;
  }
  return roleFor(state.slot, state.room.editionIndex);
}

export function selectScenario(state: RoomSelectorState): Scenario | null {
  if (state.room === null) {
    return null;
  }
  const scenarioId = state.room.scenarioIds[state.room.editionIndex];
  if (!scenarioId) {
    return null;
  }
  return getScenario(scenarioId);
}

export function selectMyBrief(state: RoomSelectorState): ScenarioRole | null {
  const scenario = selectScenario(state);
  const myRole = selectMyRole(state);
  if (scenario === null || myRole === null) {
    return null;
  }
  return scenario.roles[myRole];
}

export function selectPartnerBrief(
  state: RoomSelectorState,
): ScenarioRole | null {
  const scenario = selectScenario(state);
  const myRole = selectMyRole(state);
  if (scenario === null || myRole === null) {
    return null;
  }
  const partnerRole: Slot = myRole === 'a' ? 'b' : 'a';
  return scenario.roles[partnerRole];
}

export function selectIAmReady(state: RoomSelectorState): boolean {
  if (state.room === null || state.slot === null) {
    return false;
  }
  return state.slot === 'a' ? state.room.readyA : state.room.readyB;
}

export function selectPartnerReady(state: RoomSelectorState): boolean {
  if (state.room === null || state.slot === null) {
    return false;
  }
  return state.slot === 'a' ? state.room.readyB : state.room.readyA;
}

export function selectIsReading(state: RoomSelectorState): boolean {
  return (
    state.room !== null &&
    state.room.phase === 'scenario' &&
    state.room.timerStatus === 'idle'
  );
}

export function selectIsLastEdition(state: RoomSelectorState): boolean {
  return (
    state.room !== null &&
    state.room.scenarioIds.length > 0 &&
    state.room.editionIndex >= state.room.scenarioIds.length - 1
  );
}
