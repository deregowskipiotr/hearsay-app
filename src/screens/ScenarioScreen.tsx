import { useCallback, useState } from 'react';

import { Masthead } from '@/components/layout/Masthead';
import { ControlsMenu } from '@/components/room/ControlsMenu';
import { PartnerStatus } from '@/components/room/PartnerStatus';
import {
  ReadyTimer,
  type ScenarioViewStatus,
} from '@/components/scenario/ReadyTimer';
import { ScenarioImage } from '@/components/scenario/ScenarioImage';
import { COPY } from '@/copy';
import { useCountdown } from '@/hooks/useCountdown';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { navigate } from '@/lib/route';
import { useRoomStore } from '@/state/roomStore';
import {
  selectIAmReady,
  selectMyBrief,
  selectPartnerReady,
  selectScenario,
} from '@/state/selectors';

const ADD_TWO_MINUTES_SECONDS = 120;

export function ScenarioScreen() {
  const room = useRoomStore((state) => state.room);
  const partnerOnline = useRoomStore((state) => state.partnerOnline);
  const ready = useRoomStore((state) => state.ready);
  const pause = useRoomStore((state) => state.pause);
  const resume = useRoomStore((state) => state.resume);
  const addTime = useRoomStore((state) => state.addTime);
  const reveal = useRoomStore((state) => state.reveal);
  const next = useRoomStore((state) => state.next);
  const leave = useRoomStore((state) => state.leave);

  const scenario = useRoomStore(selectScenario);
  const myBrief = useRoomStore(selectMyBrief);
  const iAmReady = useRoomStore(selectIAmReady);
  const partnerReady = useRoomStore(selectPartnerReady);
  const countdown = useCountdown();

  const phaseFocusKey =
    room !== null ? `scenario:${room.editionIndex}` : 'scenario:empty';
  const headingRef = useFocusOnPhaseChange(phaseFocusKey);

  const [settledScenarioId, setSettledScenarioId] = useState<string | null>(
    null,
  );
  const [transitioning, setTransitioning] = useState(false);

  const currentScenarioId = scenario?.id ?? null;
  const handleImageSettled = useCallback(() => {
    setSettledScenarioId(currentScenarioId);
  }, [currentScenarioId]);

  const runOnceTransition = async (
    action: () => Promise<void>,
  ): Promise<void> => {
    if (transitioning) {
      return;
    }
    setTransitioning(true);
    try {
      await action();
    } finally {
      setTransitioning(false);
    }
  };

  const handleLeave = (): void => {
    leave();
    navigate('/');
  };

  if (room === null || scenario === null || myBrief === null) {
    return null;
  }

  const imageSettled = settledScenarioId === scenario.id;
  const viewStatus: ScenarioViewStatus =
    room.timerStatus === 'idle'
      ? 'reading'
      : room.timerStatus === 'paused'
        ? 'paused'
        : 'playing';

  const editionDateline = COPY.scenario.editionLabel(
    room.editionIndex + 1,
    room.scenarioIds.length,
  );

  return (
    <div
      data-scenario-status={viewStatus}
      className="mx-auto flex w-full max-w-360 min-h-0 flex-1 flex-col px-6 py-4 lg:px-10 lg:py-5"
    >
      <Masthead
        dateline={editionDateline}
        right={
          <ControlsMenu
            timerStatus={room.timerStatus}
            onPause={() => void pause('manual')}
            onResume={() => void resume()}
            onAddTime={() => void addTime(ADD_TWO_MINUTES_SECONDS)}
            onReveal={() => void runOnceTransition(reveal)}
            onSkip={() => void runOnceTransition(next)}
            onLeave={handleLeave}
          />
        }
      />

      <div className="mt-5 grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-9 2xl:my-auto 2xl:flex-none">
        <div className="flex min-h-0 items-center lg:col-span-7">
          <ScenarioImage
            key={scenario.id}
            src={scenario.image.src}
            alt={scenario.image.alt}
            onSettled={handleImageSettled}
          />
        </div>

        <div className="flex min-h-0 flex-col justify-between gap-4 lg:col-span-5">
          <div className="flex min-h-0 flex-col gap-4 xl:gap-5">
            <h1
              ref={headingRef}
              tabIndex={-1}
              style={{ fontStretch: '94%' }}
              className="font-display text-headline leading-[1.08] font-medium tracking-tight text-ink focus:outline-none"
            >
              {scenario.headline}
            </h1>

            <section
              aria-labelledby="scenario-secret-heading"
              className="surface-obsidian rounded-lg p-5 xl:p-6"
            >
              <span
                id="scenario-secret-heading"
                className="inline-block rounded-sm bg-accent px-2.5 py-1 font-mono text-dateline font-medium uppercase tracking-[0.16em] text-on-accent"
              >
                {COPY.scenario.secretStamp}
              </span>
              <p className="mt-3.5 font-body text-secret leading-snug text-ink">
                {myBrief.secret}
              </p>
            </section>

            <p className="font-body text-body leading-snug text-ink-muted">
              <span className="mr-2 font-mono text-dateline uppercase tracking-[0.16em] text-ink-subtle">
                {COPY.scenario.goalPrefix}
              </span>
              <span className="text-ink">{myBrief.goal}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
            <ReadyTimer
              status={viewStatus}
              timerStatus={room.timerStatus}
              pauseReason={room.pauseReason}
              remainingMs={countdown.remainingMs}
              finalMinute={countdown.finalMinute}
              ended={countdown.ended}
              imageSettled={imageSettled}
              iAmReady={iAmReady}
              onReady={() => void ready()}
              onResume={() => void resume()}
              onReveal={() => void runOnceTransition(reveal)}
            />

            <PartnerStatus
              online={partnerOnline}
              ready={partnerReady}
              showReady={viewStatus === 'reading'}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
