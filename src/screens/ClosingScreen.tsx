import { Masthead } from '@/components/layout/Masthead';
import { Button } from '@/components/ui/Button';
import { getScenario } from '@/content/scenarios';
import { COPY } from '@/copy';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { navigate } from '@/lib/route';
import { useRoomStore } from '@/state/roomStore';

export function ClosingScreen() {
  const headingRef = useFocusOnPhaseChange('closing');
  const room = useRoomStore((state) => state.room);
  const leave = useRoomStore((state) => state.leave);

  if (room === null) {
    return null;
  }

  const headlines = room.scenarioIds.map((id) => {
    try {
      return { id, headline: getScenario(id).headline };
    } catch {
      return { id, headline: id };
    }
  });

  const handleLeave = (): void => {
    leave();
    navigate('/');
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-8 py-6 lg:px-10">
      <Masthead dateline={COPY.closing.dateline} />

      <div className="my-auto max-w-3xl space-y-8 py-8">
        <h1
          ref={headingRef}
          tabIndex={-1}
          style={{ fontStretch: '94%' }}
          className="font-display text-headline leading-[1.08] font-medium tracking-tight text-ink focus:outline-none"
        >
          {COPY.closing.heading}
        </h1>

        <section
          aria-labelledby="closing-headlines-heading"
          className="surface-obsidian rounded-lg p-7"
        >
          <h2
            id="closing-headlines-heading"
            className="mb-3 font-mono text-dateline font-normal uppercase tracking-[0.16em] text-ink-subtle"
          >
            {COPY.closing.listLabel}
          </h2>
          <ol className="divide-y divide-line border-t border-line">
            {headlines.map((item, index) => (
              <li key={item.id} className="flex items-baseline gap-6 py-4">
                <span className="font-mono text-dateline uppercase tracking-[0.16em] text-ink-subtle">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="font-display text-xl font-medium tracking-tight text-ink">
                  {item.headline}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <div className="pt-2">
          <Button variant="primary" size="lg" onClick={handleLeave}>
            {COPY.closing.leaveRoom}
          </Button>
        </div>
      </div>
    </div>
  );
}
