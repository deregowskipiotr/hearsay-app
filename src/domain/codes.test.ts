import { describe, expect, it } from 'vitest';

import {
  CODE_WORDS,
  generateRoomCode,
  isValidCode,
  normalizeCode,
} from '@/domain/codes';

describe('codes', () => {
  it('provides 128 unique uppercase short words without forbidden colors or Polish diacritics', () => {
    expect(CODE_WORDS).toHaveLength(128);
    expect(new Set(CODE_WORDS).size).toBe(128);

    for (const word of CODE_WORDS) {
      expect(word).toMatch(/^[A-Z]{3,6}$/);
      expect(word).not.toMatch(/^(WHITE|BLACK)$/);
      expect(word).not.toMatch(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/);
    }
  });

  it('generates deterministic WORD-NN codes when given an injected random function', () => {
    const first = generateRoomCode(() => 0);
    expect(first).toBe(`${CODE_WORDS[0]}-10`);
    expect(isValidCode(first)).toBe(true);

    const last = generateRoomCode(() => 0.999999);
    expect(last).toBe(`${CODE_WORDS[127]}-99`);
    expect(isValidCode(last)).toBe(true);

    let step = 0;
    const sequence = [0.5, 0.25];
    const seeded = generateRoomCode(() => {
      const value = sequence[step % sequence.length];
      step += 1;
      return value;
    });
    expect(seeded).toMatch(/^[A-Z]{3,6}-\d{2}$/);
    expect(seeded).toBe(`${CODE_WORDS[64]}-32`);
  });

  it('normalizes user input by trimming, uppercasing, and collapsing separators', () => {
    expect(normalizeCode('  plum-42  ')).toBe('PLUM-42');
    expect(normalizeCode('plum 42')).toBe('PLUM-42');
    expect(normalizeCode('plum___42')).toBe('PLUM-42');
    expect(normalizeCode('plum - - 42')).toBe('PLUM-42');
    expect(normalizeCode('plum—42')).toBe('PLUM-42');
    expect(normalizeCode('-plum-42-')).toBe('PLUM-42');
  });

  it('validates properly structured room codes and rejects malformed inputs', () => {
    expect(isValidCode('PLUM-42')).toBe(true);
    expect(isValidCode('  plum 42 ')).toBe(true);
    expect(isValidCode('OTTER-07')).toBe(true);

    expect(isValidCode('')).toBe(false);
    expect(isValidCode('PLUM')).toBe(false);
    expect(isValidCode('PLUM-4')).toBe(false);
    expect(isValidCode('PLUM-421')).toBe(false);
    expect(isValidCode('AB-42')).toBe(false);
    expect(isValidCode('123-45')).toBe(false);
    expect(isValidCode('PLUM-42-EXTRA')).toBe(false);
  });
});
