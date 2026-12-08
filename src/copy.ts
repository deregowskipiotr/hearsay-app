import type { AppErrorCode } from '@/domain/types';

export interface AppCopy {
  readonly wordmark: string;
  readonly shell: {
    readonly skipToContent: string;
  };
  readonly connection: {
    readonly reconnecting: string;
    readonly error: string;
    readonly connecting: string;
  };
  readonly errors: Readonly<Record<AppErrorCode, string>>;
  readonly landing: {
    readonly tagline: string;
    readonly startRoom: string;
    readonly joinDivider: string;
    readonly codeLabel: string;
    readonly codePlaceholder: string;
    readonly join: string;
    readonly invalidCode: string;
  };
  readonly lobby: {
    readonly dateline: string;
    readonly heading: string;
    readonly roomCodeLabel: string;
    readonly copyLink: string;
    readonly copied: string;
    readonly waitingForPartner: string;
  };
  readonly intro: {
    readonly dateline: string;
    readonly heading: string;
    readonly steps: readonly [string, string, string];
    readonly gotIt: string;
    readonly waitingForPartner: string;
    readonly partnerReady: string;
    readonly partnerReading: string;
  };
  readonly scenario: {
    readonly editionLabel: (current: number, total: number) => string;
    readonly secretStamp: string;
    readonly goalPrefix: string;
    readonly imReady: string;
    readonly waitingForPartner: string;
    readonly lastMinute: string;
    readonly timesUp: string;
    readonly reveal: string;
    readonly paused: string;
    readonly pausedDisconnect: string;
    readonly resume: string;
    readonly imageLoading: string;
    readonly imageFallbackLabel: string;
    readonly timerAnnouncements: {
      readonly started: string;
      readonly oneMinuteLeft: string;
      readonly timesUp: string;
    };
  };
  readonly partner: {
    readonly online: string;
    readonly offline: string;
    readonly ready: string;
  };
  readonly controls: {
    readonly triggerLabel: string;
    readonly pause: string;
    readonly resume: string;
    readonly addTwoMinutes: string;
    readonly revealNow: string;
    readonly skipScenario: string;
    readonly backToMainPage: string;
  };
  readonly revealConfirm: {
    readonly title: string;
    readonly description: string;
    readonly keepPlaying: string;
    readonly confirmReveal: string;
  };
  readonly reveal: {
    readonly dateline: string;
    readonly yourSecret: string;
    readonly partnerSecret: string;
    readonly goalPrefix: string;
    readonly punchlineLabel: string;
    readonly nextScenario: string;
    readonly finish: string;
  };
  readonly closing: {
    readonly dateline: string;
    readonly heading: string;
    readonly listLabel: string;
    readonly leaveRoom: string;
  };
  readonly closed: {
    readonly dateline: string;
    readonly notFoundHeading: string;
    readonly notFoundBody: string;
    readonly expiredHeading: string;
    readonly expiredBody: string;
    readonly fullHeading: string;
    readonly fullBody: string;
    readonly startNewRoom: string;
  };
}

export const COPY: AppCopy = {
  wordmark: 'Hearsay',
  shell: {
    skipToContent: 'Skip to content',
  },
  connection: {
    reconnecting: 'Reconnecting to the room…',
    error: 'Connection interrupted. Check your network to keep playing.',
    connecting: 'Opening room…',
  },
  errors: {
    NOT_FOUND: 'No room matches that code. Check the spelling and try again.',
    ROOM_FULL: 'That room already has two players.',
    EXPIRED: 'That room has expired after twelve hours of inactivity.',
    INVALID_ACTION: 'That action is not available right now.',
    NETWORK: 'Could not reach the server. Check your connection and try again.',
    UNKNOWN: 'Something went wrong. Please try again.',
  },
  landing: {
    tagline: 'Two private briefs. One improbable standoff. Talk your way out.',
    startRoom: 'Start a room',
    joinDivider: 'Or join an existing room',
    codeLabel: 'Room code',
    codePlaceholder: 'PLUM-42',
    join: 'Join',
    invalidCode: 'Enter a room code like PLUM-42.',
  },
  lobby: {
    dateline: 'Press room',
    heading: 'Waiting for your partner...',
    roomCodeLabel: 'Room code',
    copyLink: 'Copy link',
    copied: 'Copied',
    waitingForPartner: 'Waiting for your partner...',
  },
  intro: {
    dateline: 'How a round works',
    heading: 'Before the first edition',
    steps: [
      'You both share the same headline and image, but each of you reads a different secret and goal.',
      'When you are both ready, the clock starts. Talk in English, ask questions, and negotiate.',
      'When time runs out — or whenever either of you reveals — compare both secrets and read the full story.',
    ],
    gotIt: 'Got it',
    waitingForPartner: 'Waiting for your partner...',
    partnerReady: 'Partner is ready',
    partnerReading: 'Partner is reading',
  },
  scenario: {
    editionLabel: (current, total) => `Edition ${current} of ${total}`,
    secretStamp: 'SECRET',
    goalPrefix: 'Your goal:',
    imReady: 'I’m ready',
    waitingForPartner: 'Waiting for your partner...',
    lastMinute: 'Last minute',
    timesUp: 'Time’s up',
    reveal: 'Reveal',
    paused: 'Paused',
    pausedDisconnect: 'Paused — partner offline',
    resume: 'Resume',
    imageLoading: 'Loading scene image',
    imageFallbackLabel: 'Scene description',
    timerAnnouncements: {
      started: 'Timer started',
      oneMinuteLeft: 'One minute left',
      timesUp: 'Time’s up',
    },
  },
  partner: {
    online: 'Partner online',
    offline: 'Partner offline',
    ready: 'Partner ready',
  },
  controls: {
    triggerLabel: 'Controls',
    pause: 'Pause',
    resume: 'Resume',
    addTwoMinutes: '+2 minutes',
    revealNow: 'Reveal now',
    skipScenario: 'Skip scenario',
    backToMainPage: 'Back to main page',
  },
  revealConfirm: {
    title: 'Reveal both secrets now?',
    description: 'Both players will see each other’s secret and goal immediately.',
    keepPlaying: 'Keep playing',
    confirmReveal: 'Reveal now',
  },
  reveal: {
    dateline: 'The full story',
    yourSecret: 'Your secret',
    partnerSecret: 'Your partner’s secret',
    goalPrefix: 'Goal:',
    punchlineLabel: 'The full story',
    nextScenario: 'Next scenario',
    finish: 'Finish',
  },
  closing: {
    dateline: 'Final edition',
    heading: 'That’s a wrap',
    listLabel: 'Tonight’s headlines',
    leaveRoom: 'Leave room',
  },
  closed: {
    dateline: 'Room closed',
    notFoundHeading: 'Room not found',
    notFoundBody:
      'We could not find a room with that link. It may have expired or the code may have a typo.',
    expiredHeading: 'This room has expired',
    expiredBody:
      'Rooms stay open for twelve hours after the last move. Start a fresh room to play again.',
    fullHeading: 'This room is full',
    fullBody:
      'Two players are already inside this room. Start a new room to begin your own session.',
    startNewRoom: 'Start a new room',
  },
} as const;
