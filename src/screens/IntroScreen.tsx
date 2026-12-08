import { Masthead } from '@/components/layout/Masthead';
import { PartnerStatus } from '@/components/room/PartnerStatus';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/copy';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { useRoomStore } from '@/state/roomStore';
import { selectIAmReady, selectPartnerReady } from '@/state/selectors';

export function IntroScreen() {
  const headingRef = useFocusOnPhaseChange('intro');
  const ready = useRoomStore((state) => state.ready);
  const partnerOnline = useRoomStore((state) => state.partnerOnline);
  const iAmReady = useRoomStore(selectIAmReady);
  const partnerReady = useRoomStore(selectPartnerReady);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-8 py-6 lg:px-10">
      <Masthead dateline={COPY.intro.dateline} />

      <div className="my-auto max-w-3xl space-y-8 py-8">
        <h1
          ref={headingRef}
          tabIndex={-1}
          style={{ fontStretch: '82%' }}
          className="font-display text-headline leading-[1.04] font-bold tracking-tight text-ink focus:outline-none"
        >
          {COPY.intro.heading}
        </h1>

        <ol className="divide-y divide-line border-y border-line">
          {COPY.intro.steps.map((step, index) => (
            <li key={step} className="flex items-baseline gap-6 py-5">
              <span className="font-mono text-dateline uppercase tracking-widest text-ink-subtle">
                {String(index + 1).padStart(2, '0')}
              </span>
              <p className="font-body text-secret leading-snug text-ink">
                {step}
              </p>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-6 pt-2">
          <Button
            variant="primary"
            size="lg"
            disabled={iAmReady}
            onClick={() => void ready()}
          >
            {iAmReady ? COPY.intro.waitingForPartner : COPY.intro.gotIt}
          </Button>

          <div className="flex items-center gap-6">
            <span className="font-mono text-dateline uppercase tracking-widest text-ink-muted">
              {partnerReady
                ? COPY.intro.partnerReady
                : COPY.intro.partnerReading}
            </span>
            <PartnerStatus
              online={partnerOnline}
              ready={partnerReady}
              showReady
            />
          </div>
        </div>
      </div>
    </div>
  );
}
