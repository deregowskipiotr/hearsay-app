import { describe, expect, it } from 'vitest';

import { roleFor } from '@/domain/roles';

describe('roleFor', () => {
  it('assigns slot a to role a on even editions and role b on odd editions, opposite for slot b', () => {
    expect(roleFor('a', 0)).toBe('a');
    expect(roleFor('b', 0)).toBe('b');

    expect(roleFor('a', 1)).toBe('b');
    expect(roleFor('b', 1)).toBe('a');

    expect(roleFor('a', 2)).toBe('a');
    expect(roleFor('b', 2)).toBe('b');
  });

  it('always assigns different roles to slot a and slot b and swaps across every consecutive edition', () => {
    for (let edition = 0; edition < 10; edition += 1) {
      const roleA = roleFor('a', edition);
      const roleB = roleFor('b', edition);
      expect(roleA).not.toBe(roleB);

      if (edition > 0) {
        expect(roleA).not.toBe(roleFor('a', edition - 1));
        expect(roleB).not.toBe(roleFor('b', edition - 1));
      }
    }
  });
});
