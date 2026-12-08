import type { Scenario } from '@/domain/types';

export const SCENARIOS: Scenario[] = [
  {
    id: 'the-borrowed-radiator',
    headline: 'Regulars Dispute Ownership of the Pub’s Only Working Radiator',
    image: {
      src: '/images/scenarios/the-borrowed-radiator.jpg',
      alt: 'An old cast-iron radiator beside a wooden booth in a dimly lit pub corner.',
      brief:
        'Dimly lit traditional pub corner, heavy cast-iron radiator against dark wood paneling, two empty pint glasses on a nearby table. Moody warm tungsten lighting. Must show radiator valves clearly. Avoid people, logos, or bright daylight.',
    },
    roles: {
      a: {
        secret:
          'You secretly bought this antique radiator from the old landlord last winter, but you lost the paper receipt. You actually want to move it to your cold garage tonight.',
        goal: 'Convince the other person to let you take the radiator home tonight.',
      },
      b: {
        secret:
          'You are the new pub manager. The radiator is completely broken and filled with warm bathwater you poured in an hour ago to keep the room looking cozy.',
        goal: 'Stop them from disconnecting the radiator without admitting it is broken.',
      },
    },
    punchline:
      'Neither of them owns a working heater, and the pub floor is one wrench turn away from a lukewarm flood.',
    durationSeconds: 600,
  },
  {
    id: 'the-silent-book-club',
    headline: 'Two Members Realise Nobody Actually Read the Monthly Novel',
    image: {
      src: '/images/scenarios/the-silent-book-club.jpg',
      alt: 'A worn hardcover book with a loose paper jacket resting on a cafe table beside two teacups.',
      brief:
        'Overhead editorial still life of a worn hardcover book with a slightly torn dust jacket on a dark wooden table, two porcelain cups of tea, soft evening lamp light. Must show the loose book jacket. Avoid readable book titles or faces.',
    },
    roles: {
      a: {
        secret:
          'You only read the back cover and three angry online reviews. You secretly wrote this month’s book under a fake name and need honest feedback to fix the sequel.',
        goal: 'Find out what they honestly thought of the ending without revealing you wrote it.',
      },
      b: {
        secret:
          'You never opened the book because your dog chewed it on Monday. You accidentally brought a gardening manual wrapped in the novel’s dust jacket and are improvising from memory.',
        goal: 'Keep the discussion going for ten minutes without admitting you never read it.',
      },
    },
    punchline:
      'The author spent an hour taking careful notes on plot advice inspired entirely by a chapter about pruning tomatoes.',
    durationSeconds: 600,
  },
  {
    id: 'the-missing-prize-marrow',
    headline: 'Village Vegetable Show Plunges Into Secret Marrow Negotiations',
    image: {
      src: '/images/scenarios/the-missing-prize-marrow.jpg',
      alt: 'An oversized striped green marrow displayed on a wooden trestle table inside a quiet village hall.',
      brief:
        'Editorial photograph of a comically huge striped green marrow on a wooden trestle table in an empty village hall, small brass scale nearby, overcast window light. Must show the marrow as the centerpiece. Avoid crowds, text banners, or bright plastic.',
    },
    roles: {
      a: {
        secret:
          'You accidentally dropped the judge’s favourite giant marrow off your wheelbarrow this morning. You glued it back together with kitchen flour paste, and it will collapse if anyone lifts it.',
        goal: 'Persuade the other person to judge the marrow without touching or weighing it.',
      },
      b: {
        secret:
          'You are the show judge, and you already promised first prize to your cousin’s smaller pumpkin. You need a technical rule excuse to disqualify this marrow before the crowd notices.',
        goal: 'Get the grower to withdraw the marrow voluntarily without looking unfair.',
      },
    },
    punchline:
      'Both sides negotiated fiercely over a vegetable held together by pancake batter and a competition already rigged for a pumpkin.',
    durationSeconds: 600,
  },
  {
    id: 'the-haunted-storage-unit',
    headline: 'Tenant and Manager Debate Strange Noises in Unit 14',
    image: {
      src: '/images/scenarios/the-haunted-storage-unit.jpg',
      alt: 'A long corridor of steel storage doors lit by cool overhead lamps, with unit number 14 in focus.',
      brief:
        'Quiet industrial storage corridor at dusk, rows of corrugated metal doors, unit number 14 clearly visible with a heavy padlock, dramatic shadows and muted amber overhead lights. Avoid ghosts, people, or horror cliches.',
    },
    roles: {
      a: {
        secret:
          'You have been secretly rehearsing an acoustic trombone solo inside your storage unit every evening because your neighbours complained. You left your sheet music and folding chair locked inside.',
        goal: 'Get the manager to unlock Unit 14 tonight without admitting you play music there.',
      },
      b: {
        secret:
          'You heard strange brass groaning from Unit 14 and advertised the building online as a haunted attraction. A paying tour group arrives in twenty minutes, and the unit must stay shut.',
        goal: 'Keep the tenant out of Unit 14 until tomorrow without mentioning the tour.',
      },
    },
    punchline:
      'Twenty paying ghost hunters spent the evening listening intently to a nervous accountant practising jazz scales behind a metal door.',
    durationSeconds: 600,
  },
  {
    id: 'the-shared-umbrella-pact',
    headline: 'Two Strangers Argue Over an Alarmingly Expensive Lost Umbrella',
    image: {
      src: '/images/scenarios/the-shared-umbrella-pact.jpg',
      alt: 'A polished curved wooden umbrella handle resting on a wet stone ledge outside a rainy doorway.',
      brief:
        'Close-up moody photograph of an ornate curved wooden umbrella handle on a rain-slicked stone cafe table at night, warm streetlamp reflections in the background. Must show craftsmanship of the handle. Avoid faces or text.',
    },
    roles: {
      a: {
        secret:
          'You accidentally swapped your cheap broken umbrella for this handmade wooden one at the coat check. Inside the handle you just found a tiny brass key to an unknown locker.',
        goal: 'Find out what the tiny key opens before deciding whether to return the umbrella.',
      },
      b: {
        secret:
          'This umbrella belongs to your strict boss, who fired the last assistant for losing his hat. You do not care about the key, which only opens an empty bicycle shed.',
        goal: 'Get the umbrella back immediately without admitting it is not actually yours.',
      },
    },
    punchline:
      'A tense hostage negotiation was conducted over a bicycle shed key and an umbrella neither negotiator actually owned.',
    durationSeconds: 600,
  },
  {
    id: 'the-fake-art-appraisal',
    headline: 'Gallery Owner and Collector Inspect a Suspiciously Familiar Painting',
    image: {
      src: '/images/scenarios/the-fake-art-appraisal.jpg',
      alt: 'A heavily gilded antique frame holding a dark abstract seascape leaning against a quiet gallery wall.',
      brief:
        'Quiet small art gallery interior in evening light, a dark moody seascape painting in an overly ornate gold wooden frame resting on a wooden easel. Must highlight the contrast between fancy frame and simple painting. Avoid people or labels.',
    },
    roles: {
      a: {
        secret:
          'You painted this gloomy seascape yourself in an evening class and put an antique frame around it to impress your relatives. You are terrified an expert will spot fresh paint.',
        goal: 'Leave the gallery with the painting intact without admitting you painted it yourself.',
      },
      b: {
        secret:
          'You are not really an art appraiser; you are the gallery’s plumber covering the front desk for lunch. You desperately want to buy the frame because it matches your hallway mirror.',
        goal: 'Convince the owner to sell you just the wooden frame for a low price.',
      },
    },
    punchline:
      'An amateur painter and an undercover plumber spent ten minutes praising brushwork neither of them could identify.',
    durationSeconds: 600,
  },
  {
    id: 'the-midnight-bakery-trade',
    headline: 'Two Neighbours Meet at Midnight Over an Unapproved Sourdough Starter',
    image: {
      src: '/images/scenarios/the-midnight-bakery-trade.jpg',
      alt: 'A glass jar of pale bubbling dough tied with twine on a quiet kitchen counter at night.',
      brief:
        'Editorial night still life of a glass Mason jar filled with pale bubbly sourdough starter, tied with brown twine on a dark slate kitchen counter, soft stove lamp light. Avoid hands, faces, or modern brand labels.',
    },
    roles: {
      a: {
        secret:
          'You killed your neighbour’s twenty-year-old sourdough starter while house-sitting by storing it near the oven. You replaced it with shop-bought yogurt and flour, and it smells slightly of vanilla.',
        goal: 'Hand over the jar and leave before they open the lid and smell it.',
      },
      b: {
        secret:
          'You secretly hate baking and only kept the starter to win arguments on the street group chat. You want your neighbour to keep it forever, but you cannot admit it.',
        goal: 'Persuade your neighbour to keep caring for the starter for another month.',
      },
    },
    punchline:
      'Both neighbours fought politely to pass custody of a glass jar containing warm vanilla yogurt pretending to be heritage bread.',
    durationSeconds: 600,
  },
  {
    id: 'the-wrong-wedding-speech',
    headline: 'Two Guests Realise They Were Both Hired as Best Man',
    image: {
      src: '/images/scenarios/the-wrong-wedding-speech.jpg',
      alt: 'A vintage brass microphone and two folded cream note cards beside a champagne glass on a banquet table.',
      brief:
        'Dimly lit banquet table edge before a reception toast, a classic tabletop microphone, folded cream speech cards, and a half-full champagne flute on dark linen. Warm tungsten bokeh. Avoid people or visible text on cards.',
    },
    roles: {
      a: {
        secret:
          'You are not a friend of the groom at all; you wandered in from the conference next door for the free buffet and someone handed you the microphone schedule.',
        goal: 'Escape the top table with a full plate without causing a scene.',
      },
      b: {
        secret:
          'You are the groom’s real best man, but you accidentally left your speech on the train and forgot the bride’s surname. You think this confident stranger is a professional speechwriter.',
        goal: 'Get the other person to deliver the opening toast in your place.',
      },
    },
    punchline:
      'The wedding guests applauded a heartfelt five-minute toast about regional logistics delivered by a man holding two sausage rolls.',
    durationSeconds: 600,
  },
  {
    id: 'the-committee-chair-standoff',
    headline: 'Two Residents Battle to Avoid Chairing the Street Parking Committee',
    image: {
      src: '/images/scenarios/the-committee-chair-standoff.jpg',
      alt: 'A row of folding wooden chairs and a tin of biscuits on a table in a quiet community room.',
      brief:
        'Quiet municipal meeting room at night, a polished wooden table with a metal biscuit tin, stacked manila folders, and empty folding chairs in shadow. Dry editorial documentary tone. Avoid people or signs.',
    },
    roles: {
      a: {
        secret:
          'You secretly own three vans parked illegally on the next street. If you become committee chair, everyone will inspect the parking map; if the other person wins, they might tow them.',
        goal: 'Ensure the committee delays all new parking inspections until next spring.',
      },
      b: {
        secret:
          'You only joined the committee because the meeting room has free biscuits and quiet heating. You accidentally nominated yourself last week and need a polite reason to drop out tonight.',
        goal: 'Convince the other resident to take the chair position before the vote.',
      },
    },
    punchline:
      'After an exhausting debate, the committee unanimously voted to postpone all parking rules and double the annual biscuit budget.',
    durationSeconds: 600,
  },
  {
    id: 'the-mysterious-office-plant',
    headline: 'Two Coworkers Negotiate the Fate of an Unusually Tall Fern',
    image: {
      src: '/images/scenarios/the-mysterious-office-plant.jpg',
      alt: 'A towering potted fern standing beside a dark wood desk in a deserted evening office.',
      brief:
        'Empty office corner after hours lit by a single warm desk lamp, an absurdly tall potted fern in a ceramic planter beside a dark desk, quiet shadows on the wall. Must show the pot rim clearly. Avoid people or bright screens.',
    },
    roles: {
      a: {
        secret:
          'You accidentally broke the office coffee machine and hid the missing metal filter inside the soil of this giant fern. You need five quiet minutes alone with the pot.',
        goal: 'Get the other person to leave the fern with you unsupervised.',
      },
      b: {
        secret:
          'You secretly replaced the dying real fern with an expensive plastic copy last month so the boss would not blame you. If anyone digs in the pot, they will feel foam.',
        goal: 'Stop the other person from watering, repotting, or touching the fern’s soil.',
      },
    },
    punchline:
      'The coffee filter was eventually recovered from a block of green florist foam, ending two separate office cover-ups at once.',
    durationSeconds: 600,
  },
];

const SCENARIO_BY_ID = new Map<string, Scenario>(
  SCENARIOS.map((scenario) => [scenario.id, scenario]),
);

function boundedIndex(value: number, length: number): number {
  const clamped = Number.isFinite(value)
    ? Math.min(Math.max(value, 0), 1 - Number.EPSILON)
    : 0;
  return Math.floor(clamped * length);
}

export function pickScenarioIds(
  count: number,
  random: () => number = Math.random,
): string[] {
  if (!Number.isInteger(count) || count < 0 || count > SCENARIOS.length) {
    throw new RangeError(
      `count must be an integer between 0 and ${SCENARIOS.length}, received ${count}.`,
    );
  }

  const pool = SCENARIOS.map((scenario) => scenario.id);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = boundedIndex(random(), i + 1);
    const current = pool[i];
    const swap = pool[j];
    pool[i] = swap;
    pool[j] = current;
  }

  return pool.slice(0, count);
}

export function getScenario(id: string): Scenario {
  const scenario = SCENARIO_BY_ID.get(id);
  if (!scenario) {
    throw new Error(`Unknown scenario id: "${id}".`);
  }
  return scenario;
}
