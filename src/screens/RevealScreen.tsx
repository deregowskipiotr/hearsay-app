import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

import { Masthead } from '@/components/layout/Masthead';
import { Button } from '@/components/ui/Button';
import { getScenario } from '@/content/scenarios';
import { COPY } from '@/copy';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { navigate } from '@/lib/route';
import { useRoomStore } from '@/state/roomStore';
import {
  selectIsLastEdition,
  selectMyBrief,
  selectPartnerBrief,
  selectScenario,
} from '@/state/selectors';

const REDUCED_FADE = {
  duration: 0.15,
  ease: 'easeOut',
} as const;

export function RevealScreen() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const room = useRoomStore((state) => state.room);
  const next = useRoomStore((state) => state.next);
  const leave = useRoomStore((state) => state.leave);
  const scenario = useRoomStore(selectScenario);
  const myBrief = useRoomStore(selectMyBrief);
  const partnerBrief = useRoomStore(selectPartnerBrief);
  const isLastEdition = useRoomStore(selectIsLastEdition);
  const [advancing, setAdvancing] = useState(false);

  const handleNext = async (): Promise<void> => {
    if (advancing) {
      return;
    }
    setAdvancing(true);
    try {
      await next();
    } finally {
      setAdvancing(false);
    }
  };

  const handleLeave = (): void => {
    leave();
    navigate('/');
  };

  const headingRef = useFocusOnPhaseChange(
    room !== null ? `reveal:${room.editionIndex}` : 'reveal:empty',
  );

  const nextScenarioId =
    room !== null ? (room.scenarioIds[room.editionIndex + 1] ?? null) : null;

  useEffect(() => {
    if (nextScenarioId === null) {
      return;
    }
    try {
      const nextScenario = getScenario(nextScenarioId);
      const preload = new Image();
      preload.src = nextScenario.image.src;
    } catch {
      // Ignore unknown scenario ids during preload.
    }
  }, [nextScenarioId]);

  if (
    room === null ||
    scenario === null ||
    myBrief === null ||
    partnerBrief === null
  ) {
    return null;
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-8 py-6 lg:px-10">
      <Masthead
        dateline={`${COPY.reveal.dateline} · ${COPY.scenario.editionLabel(room.editionIndex + 1, room.scenarioIds.length)}`}
        right={
          <Button variant="ghost" size="md" onClick={handleLeave}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{COPY.controls.backToMainPage}</span>
          </Button>
        }
      />

      <div className="my-auto space-y-6 py-8">
        <h1
          ref={headingRef}
          tabIndex={-1}
          style={{ fontStretch: '94%' }}
          className="font-display text-headline leading-[1.08] font-medium tracking-tight text-ink focus:outline-none"
        >
          {scenario.headline}
        </h1>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <motion.section
            aria-labelledby="reveal-your-secret-heading"
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 24 }
            }
            animate={{ opacity: 1, x: 0 }}
            transition={
              prefersReducedMotion
                ? REDUCED_FADE
                : { duration: 0.36, ease: 'easeOut' }
            }
            className="surface-obsidian flex flex-col justify-between gap-4 rounded-lg p-6"
          >
            <div>
              <h2
                id="reveal-your-secret-heading"
                className="font-mono text-dateline font-medium uppercase tracking-[0.16em] text-ink-subtle"
              >
                {COPY.reveal.yourSecret}
              </h2>
              <p className="mt-3.5 font-body text-secret leading-snug text-ink">
                {myBrief.secret}
              </p>
            </div>
            <p className="border-t border-line pt-4 font-body text-body text-ink-muted">
              <span className="mr-2 font-mono text-dateline uppercase tracking-[0.16em] text-ink-subtle">
                {COPY.reveal.goalPrefix}
              </span>
              <span>{myBrief.goal}</span>
            </p>
          </motion.section>

          <motion.section
            aria-labelledby="reveal-partner-secret-heading"
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 36 }
            }
            animate={{ opacity: 1, x: 0 }}
            transition={
              prefersReducedMotion
                ? REDUCED_FADE
                : { duration: 0.42, delay: 0.08, ease: 'easeOut' }
            }
            className="surface-obsidian flex flex-col justify-between gap-4 rounded-lg p-6"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="reveal-partner-secret-heading"
                  className="font-mono text-dateline font-medium uppercase tracking-[0.16em] text-ink-subtle"
                >
                  {COPY.reveal.partnerSecret}
                </h2>
                <motion.span
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 1.06 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  transition={
                    prefersReducedMotion
                      ? REDUCED_FADE
                      : { duration: 0.22, delay: 0.28, ease: 'easeOut' }
                  }
                  className="inline-block rounded-sm bg-accent px-2.5 py-1 font-mono text-dateline font-medium uppercase tracking-[0.16em] text-on-accent"
                >
                  {COPY.scenario.secretStamp}
                </motion.span>
              </div>
              <p className="mt-3.5 font-body text-secret leading-snug text-ink">
                {partnerBrief.secret}
              </p>
            </div>
            <p className="border-t border-line pt-4 font-body text-body text-ink-muted">
              <span className="mr-2 font-mono text-dateline uppercase tracking-[0.16em] text-ink-subtle">
                {COPY.reveal.goalPrefix}
              </span>
              <span>{partnerBrief.goal}</span>
            </p>
          </motion.section>
        </div>

        <motion.section
          aria-labelledby="reveal-punchline-heading"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={
            prefersReducedMotion
              ? REDUCED_FADE
              : { duration: 0.22, delay: 0.28, ease: 'easeOut' }
          }
          className="surface-obsidian-elevated rounded-lg p-6"
        >
          <h2
            id="reveal-punchline-heading"
            className="font-mono text-dateline font-medium uppercase tracking-[0.16em] text-ink-muted"
          >
            {COPY.reveal.punchlineLabel}
          </h2>
          <p className="mt-2 font-body text-secret leading-snug text-ink">
            {scenario.punchline}
          </p>
        </motion.section>

        <div className="pt-2">
          <Button
            variant="primary"
            size="lg"
            disabled={advancing}
            onClick={() => void handleNext()}
          >
            {isLastEdition ? COPY.reveal.finish : COPY.reveal.nextScenario}
          </Button>
        </div>
      </div>
    </div>
  );
}