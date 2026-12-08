import { describe, expect, it } from 'vitest';

import { computeTimerAnnouncement } from '@/components/scenario/timerAnnouncement';
import { COPY } from '@/copy';

describe('computeTimerAnnouncement', () => {
  it('announces only the three timer milestones and stays silent while idle', () => {
    expect(computeTimerAnnouncement('idle', false, false)).toBe('');
    expect(computeTimerAnnouncement('running', false, false)).toBe(
      COPY.scenario.timerAnnouncements.started,
    );
    expect(computeTimerAnnouncement('paused', false, false)).toBe(
      COPY.scenario.timerAnnouncements.started,
    );
    expect(computeTimerAnnouncement('running', true, false)).toBe(
      COPY.scenario.timerAnnouncements.oneMinuteLeft,
    );
    expect(computeTimerAnnouncement('running', true, true)).toBe(
      COPY.scenario.timerAnnouncements.timesUp,
    );
  });
});
