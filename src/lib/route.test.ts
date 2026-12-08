import { describe, expect, it } from 'vitest';

import { parseRoute, roomPath } from '@/lib/route';

describe('route', () => {
  it('parses landing route', () => {
    expect(parseRoute('/')).toEqual({ kind: 'landing' });
    expect(parseRoute('/?ref=meet')).toEqual({ kind: 'landing' });
  });

  it('parses and normalizes valid /room/:code routes', () => {
    expect(parseRoute('/room/PLUM-42')).toEqual({
      kind: 'room',
      code: 'PLUM-42',
    });
    expect(parseRoute('/room/plum-42/')).toEqual({
      kind: 'room',
      code: 'PLUM-42',
    });
    expect(parseRoute('/room/plum%2042')).toEqual({
      kind: 'room',
      code: 'PLUM-42',
    });
  });

  it('returns notFound for unknown paths or malformed room codes', () => {
    expect(parseRoute('/about')).toEqual({
      kind: 'notFound',
      pathname: '/about',
    });
    expect(parseRoute('/room/bad')).toEqual({
      kind: 'notFound',
      pathname: '/room/bad',
    });
    expect(parseRoute('/room/PLUM-42/extra')).toEqual({
      kind: 'notFound',
      pathname: '/room/PLUM-42/extra',
    });
    expect(parseRoute('/room/%E0%A4%A')).toEqual({
      kind: 'notFound',
      pathname: '/room/%E0%A4%A',
    });
  });

  it('builds normalized room paths', () => {
    expect(roomPath(' plum 42 ')).toBe('/room/PLUM-42');
  });
});
