import { describe, expect, it } from 'vitest';

import { SCENARIOS, getScenario, pickScenarioIds } from '@/content/scenarios';

const POLISH_DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const FORBIDDEN_COLORS = /#fff\b|#ffffff\b|#000\b|#000000\b|\bwhite\b|\bblack\b/i;
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
}

describe('scenarios', () => {
  it('provides 10 unique scenarios satisfying all content, word-limit, and image rules', () => {
    expect(SCENARIOS).toHaveLength(10);

    const seenIds = new Set<string>();

    for (const scenario of SCENARIOS) {
      expect(scenario.id).toMatch(KEBAB_CASE);
      expect(seenIds.has(scenario.id)).toBe(false);
      seenIds.add(scenario.id);

      expect(wordCount(scenario.headline)).toBeLessThanOrEqual(10);
      expect(wordCount(scenario.roles.a.secret)).toBeLessThanOrEqual(35);
      expect(wordCount(scenario.roles.a.goal)).toBeLessThanOrEqual(15);
      expect(
        wordCount(scenario.roles.a.secret) + wordCount(scenario.roles.a.goal),
      ).toBeLessThanOrEqual(50);

      expect(wordCount(scenario.roles.b.secret)).toBeLessThanOrEqual(35);
      expect(wordCount(scenario.roles.b.goal)).toBeLessThanOrEqual(15);
      expect(
        wordCount(scenario.roles.b.secret) + wordCount(scenario.roles.b.goal),
      ).toBeLessThanOrEqual(50);

      expect(wordCount(scenario.punchline)).toBeLessThanOrEqual(25);
      expect(scenario.durationSeconds).toBeGreaterThanOrEqual(480);
      expect(scenario.durationSeconds).toBeLessThanOrEqual(720);

      expect(scenario.roles.a.secret).not.toBe(scenario.roles.b.secret);
      expect(scenario.roles.a.goal).not.toBe(scenario.roles.b.goal);

      expect(scenario.image.src).toBe(`/images/scenarios/${scenario.id}.jpg`);
      expect(scenario.image.alt.trim().length).toBeGreaterThan(0);
      expect(scenario.image.brief.trim().length).toBeGreaterThan(0);

      const allStrings = [
        scenario.id,
        scenario.headline,
        scenario.image.src,
        scenario.image.alt,
        scenario.image.brief,
        scenario.roles.a.secret,
        scenario.roles.a.goal,
        scenario.roles.b.secret,
        scenario.roles.b.goal,
        scenario.punchline,
      ];

      for (const value of allStrings) {
        expect(value).not.toMatch(POLISH_DIACRITICS);
        expect(value).not.toMatch(FORBIDDEN_COLORS);
      }
    }
  });

  it('picks distinct scenario ids deterministically and validates count bounds', () => {
    const fiveA = pickScenarioIds(5, () => 0.3);
    const fiveB = pickScenarioIds(5, () => 0.3);
    expect(fiveA).toEqual(fiveB);
    expect(fiveA).toHaveLength(5);
    expect(new Set(fiveA).size).toBe(5);

    for (const id of fiveA) {
      expect(getScenario(id).id).toBe(id);
    }

    const all = pickScenarioIds(SCENARIOS.length, () => 0);
    expect(new Set(all).size).toBe(SCENARIOS.length);

    expect(() => pickScenarioIds(-1)).toThrow(RangeError);
    expect(() => pickScenarioIds(SCENARIOS.length + 1)).toThrow(RangeError);
    expect(() => pickScenarioIds(2.5)).toThrow(RangeError);
  });

  it('returns the scenario by id and throws for unknown ids', () => {
    const first = SCENARIOS[0];
    expect(getScenario(first.id)).toBe(first);
    expect(() => getScenario('does-not-exist')).toThrow(/Unknown scenario id/);
  });
});
