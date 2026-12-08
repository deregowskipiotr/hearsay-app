import { COPY } from '@/copy';
import type { TimerStatus } from '@/domain/types';

export function computeTimerAnnouncement(
  timerStatus: TimerStatus,
  finalMinute: boolean,
  ended: boolean,
): string {
  if (timerStatus === 'idle') {
    return '';
  }
  if (ended) {
    return COPY.scenario.timerAnnouncements.timesUp;
  }
  if (finalMinute) {
    return COPY.scenario.timerAnnouncements.oneMinuteLeft;
  }
  return COPY.scenario.timerAnnouncements.started;
}
