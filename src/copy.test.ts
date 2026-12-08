import { describe, expect, it } from 'vitest';

import { COPY } from '@/copy';

const POLISH_DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.flatMap(collectStrings);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).flatMap(collectStrings);
  }
  return [];
}

describe('COPY', () => {
  it('exposes the Hearsay wordmark, edition formatter, and English-only strings', () => {
    expect(COPY.wordmark).toBe('Hearsay');
    expect(COPY.shell.skipToContent.length).toBeGreaterThan(0);
    expect(COPY.scenario.editionLabel(3, 5)).toBe('Edition 3 of 5');

    const strings = collectStrings(COPY);
    expect(strings.length).toBeGreaterThan(20);
    for (const text of strings) {
      expect(text.trim().length).toBeGreaterThan(0);
      expect(text).not.toMatch(POLISH_DIACRITICS);
    }
  });
});
