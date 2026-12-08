import { useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';

import { AppShell } from '@/components/layout/AppShell';
import { Masthead } from '@/components/layout/Masthead';
import { ConnectionBanner } from '@/components/room/ConnectionBanner';
import { COPY } from '@/copy';
import { normalizeCode } from '@/domain/codes';
import { useDisconnectGuard } from '@/hooks/useDisconnectGuard';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { useRoute } from '@/lib/route';
import { ClosingScreen } from '@/screens/ClosingScreen';
import { IntroScreen } from '@/screens/IntroScreen';
import { LandingScreen } from '@/screens/LandingScreen';
import { LobbyScreen } from '@/screens/LobbyScreen';
import { RevealScreen } from '@/screens/RevealScreen';
import { RoomClosedScreen } from '@/screens/RoomClosedScreen';
import { ScenarioScreen } from '@/screens/ScenarioScreen';
import { useRoomStore } from '@/state/roomStore';

const PHASE_FADE_TRANSITION = {
  duration: 0.18,
  ease: 'easeOut',
} as const;

function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

interface ConnectingViewProps {
  message: string;
}

function ConnectingView({ message }: ConnectingViewProps) {
  const headingRef = useFocusOnPhaseChange('connecting');

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-8 py-6 lg:px-10">
      <Masthead />
      <div className="my-auto py-10">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-mono text-dateline font-normal uppercase tracking-widest text-ink-subtle focus:outline-none"
        >
          {message}
        </h1>
      </div>
    </div>
  );
}

interface RoomViewProps {
  code: string;
}

function RoomView({ code }: RoomViewProps) {
  useDisconnectGuard();

  const room = useRoomStore((state) => state.room);
  const error = useRoomStore((state) => state.error);
  const rejoin = useRoomStore((state) => state.rejoin);

  useEffect(() => {
    const current = useRoomStore.getState().room;
    if (
      current === null ||
      normalizeCode(current.code) !== normalizeCode(code)
    ) {
      void rejoin(code);
    }
  }, [code, rejoin]);

  const phaseKey =
    room === null
      ? error === 'NOT_FOUND' || error === 'EXPIRED' || error === 'ROOM_FULL'
        ? `closed:${error}`
        : 'connecting'
      : room.phase === 'scenario' || room.phase === 'reveal'
        ? `${room.phase}:${room.editionIndex}`
        : room.phase;

  const renderPhase = () => {
    if (room === null) {
      if (
        error === 'NOT_FOUND' ||
        error === 'EXPIRED' ||
        error === 'ROOM_FULL'
      ) {
        return <RoomClosedScreen reason={error} />;
      }

      return (
        <ConnectingView
          message={
            error !== null ? COPY.errors[error] : COPY.connection.connecting
          }
        />
      );
    }

    switch (room.phase) {
      case 'lobby':
        return <LobbyScreen />;
      case 'intro':
        return <IntroScreen />;
      case 'scenario':
        return <ScenarioScreen />;
      case 'reveal':
        return <RevealScreen />;
      case 'closing':
        return <ClosingScreen />;
      default:
        return assertNever(room.phase);
    }
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={phaseKey}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={PHASE_FADE_TRANSITION}
        className="flex min-h-0 flex-1 flex-col"
      >
        {renderPhase()}
      </motion.div>
    </AnimatePresence>
  );
}

export function App() {
  const route = useRoute();
  const connection = useRoomStore((state) => state.connection);

  const showBanner = route.kind === 'room';
  const routeKey =
    route.kind === 'room' ? `room:${route.code}` : route.kind;

  const renderRoute = () => {
    switch (route.kind) {
      case 'landing':
        return <LandingScreen />;
      case 'room':
        return <RoomView code={route.code} />;
      case 'notFound':
        return <RoomClosedScreen reason="NOT_FOUND" />;
      default:
        return assertNever(route);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        banner={showBanner ? <ConnectionBanner status={connection} /> : null}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={routeKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={PHASE_FADE_TRANSITION}
            className="flex min-h-0 flex-1 flex-col"
          >
            {renderRoute()}
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </MotionConfig>
  );
}
