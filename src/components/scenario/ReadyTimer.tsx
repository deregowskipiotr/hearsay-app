import { LayoutGroup, motion, useReducedMotion } from 'motion/react';

import { computeTimerAnnouncement } from '@/components/scenario/timerAnnouncement';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/copy';
import { formatClock } from '@/domain/timer';
import type { PauseReason, TimerStatus } from '@/domain/types';

export type ScenarioViewStatus = 'reading' | 'playing' | 'paused';

export interface ReadyTimerProps {
  status: ScenarioViewStatus;
  timerStatus: TimerStatus;
  pauseReason: PauseReason | null;
  remainingMs: number | null;
  finalMinute: boolean;
  ended: boolean;
  imageSettled: boolean;
  iAmReady: boolean;
  onReady: () => void;
  onResume: () => void;
  onReveal: () => void;
}

const MORPH_TRANSITION = {
  duration: 0.35,
  ease: 'easeOut',
} as const;

const INSTANT_TRANSITION = {
  duration: 0,
} as const;

function assertNever(value: never): never {
  throw new Error(`Unexpected scenario status: ${String(value)}`);
}

export function ReadyTimer({
  status,
  timerStatus,
  pauseReason,
  remainingMs,
  finalMinute,
  ended,
  imageSettled,
  iAmReady,
  onReady,
  onResume,
  onReveal,
}: ReadyTimerProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const announcement = computeTimerAnnouncement(timerStatus, finalMinute, ended);
  const formattedClock = formatClock(remainingMs ?? 0);

  const sharedLayoutId = prefersReducedMotion ? undefined : 'ready-to-timer';
  const morphTransition = prefersReducedMotion
    ? INSTANT_TRANSITION
    : MORPH_TRANSITION;

  const renderBody = () => {
    switch (status) {
      case 'reading':
        return (
          <motion.div
            key="ready-action"
            layoutId={sharedLayoutId}
            transition={morphTransition}
            className="inline-flex"
          >
            <Button
              variant="primary"
              size="lg"
              disabled={!imageSettled || iAmReady}
              onClick={onReady}
            >
              {iAmReady ? COPY.scenario.waitingForPartner : COPY.scenario.imReady}
            </Button>
          </motion.div>
        );

      case 'playing':
        if (ended) {
          return (
            <div className="flex flex-wrap items-center gap-4">
              <motion.div
                key="timer-display"
                layoutId={sharedLayoutId}
                transition={morphTransition}
                className="inline-flex items-baseline gap-3"
              >
                <span
                  role="timer"
                  className="font-mono text-3xl font-semibold tracking-widest text-accent tabular-nums"
                >
                  {formattedClock}
                </span>
                <span className="font-mono text-dateline font-medium uppercase tracking-widest text-accent">
                  {COPY.scenario.timesUp}
                </span>
              </motion.div>
              <Button variant="primary" size="lg" onClick={onReveal}>
                {COPY.scenario.reveal}
              </Button>
            </div>
          );
        }

        return (
          <motion.div
            key="timer-display"
            layoutId={sharedLayoutId}
            transition={morphTransition}
            className="inline-flex items-baseline gap-3"
          >
            <span
              role="timer"
              className={
                finalMinute
                  ? 'font-mono text-4xl font-semibold tracking-widest text-accent tabular-nums'
                  : 'font-mono text-4xl font-medium tracking-widest text-ink-muted tabular-nums'
              }
            >
              {formattedClock}
            </span>
            {finalMinute ? (
              <span className="font-mono text-dateline font-medium uppercase tracking-widest text-accent">
                {COPY.scenario.lastMinute}
              </span>
            ) : null}
          </motion.div>
        );

      case 'paused':
        return (
          <div className="flex flex-wrap items-center gap-4">
            <motion.div
              key="timer-display"
              layoutId={sharedLayoutId}
              transition={morphTransition}
              className="inline-flex items-baseline gap-3"
            >
              <span
                role="timer"
                className="font-mono text-3xl font-medium tracking-widest text-ink-muted tabular-nums"
              >
                {formattedClock}
              </span>
              <span className="font-mono text-dateline uppercase tracking-widest text-ink-subtle">
                {pauseReason === 'disconnect'
                  ? COPY.scenario.pausedDisconnect
                  : COPY.scenario.paused}
              </span>
            </motion.div>
            <Button variant="secondary" size="md" onClick={onResume}>
              {COPY.scenario.resume}
            </Button>
          </div>
        );

      default:
        return assertNever(status);
    }
  };

  return (
    <LayoutGroup>
      <div className="flex min-h-12 items-center">
        {renderBody()}
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </span>
      </div>
    </LayoutGroup>
  );
}
