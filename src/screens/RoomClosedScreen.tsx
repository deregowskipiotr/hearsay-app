import { useState } from 'react';

import { Masthead } from '@/components/layout/Masthead';
import { Button } from '@/components/ui/Button';
import { COPY } from '@/copy';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { navigate, roomPath } from '@/lib/route';
import { useRoomStore } from '@/state/roomStore';

export type RoomClosedReason = 'NOT_FOUND' | 'EXPIRED' | 'ROOM_FULL';

export interface RoomClosedScreenProps {
  reason: RoomClosedReason;
}

function assertNever(value: never): never {
  throw new Error(`Unexpected room closed reason: ${String(value)}`);
}

function getClosedCopy(reason: RoomClosedReason): {
  heading: string;
  body: string;
} {
  switch (reason) {
    case 'NOT_FOUND':
      return {
        heading: COPY.closed.notFoundHeading,
        body: COPY.closed.notFoundBody,
      };
    case 'EXPIRED':
      return {
        heading: COPY.closed.expiredHeading,
        body: COPY.closed.expiredBody,
      };
    case 'ROOM_FULL':
      return {
        heading: COPY.closed.fullHeading,
        body: COPY.closed.fullBody,
      };
    default:
      return assertNever(reason);
  }
}

export function RoomClosedScreen({ reason }: RoomClosedScreenProps) {
  const headingRef = useFocusOnPhaseChange(`closed:${reason}`);
  const createRoom = useRoomStore((state) => state.createRoom);
  const [busy, setBusy] = useState(false);
  const { heading, body } = getClosedCopy(reason);

  const handleStartNewRoom = async (): Promise<void> => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const created = await createRoom();
      if (created !== null) {
        navigate(roomPath(created.code));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-8 py-6 lg:px-10">
      <Masthead dateline={COPY.closed.dateline} />

      <div className="my-auto max-w-2xl space-y-6 py-10">
        <div className="surface-obsidian space-y-6 rounded-lg p-8">
          <h1
            ref={headingRef}
            tabIndex={-1}
            style={{ fontStretch: '94%' }}
            className="font-display text-headline leading-[1.08] font-medium tracking-tight text-ink focus:outline-none"
          >
            {heading}
          </h1>
          <p className="font-body text-secret leading-snug text-ink-muted">
            {body}
          </p>
          <div className="pt-2">
            <Button
              variant="primary"
              size="lg"
              disabled={busy}
              onClick={() => void handleStartNewRoom()}
            >
              {COPY.closed.startNewRoom}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
