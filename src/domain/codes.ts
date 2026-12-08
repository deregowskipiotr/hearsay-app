export const CODE_WORDS: readonly string[] = [
  // Plants & food (16)
  'PLUM',
  'FIG',
  'LIME',
  'MINT',
  'OLIVE',
  'PEACH',
  'MANGO',
  'MELON',
  'ONION',
  'CLOVE',
  'BASIL',
  'SAGE',
  'ACORN',
  'CEDAR',
  'MAPLE',
  'BIRCH',
  // Animals (16)
  'OTTER',
  'BADGER',
  'FOX',
  'OWL',
  'ROBIN',
  'FINCH',
  'RAVEN',
  'EAGLE',
  'SWAN',
  'DUCK',
  'GOAT',
  'PANDA',
  'TIGER',
  'ZEBRA',
  'BISON',
  'GECKO',
  // Everyday objects (16)
  'MUG',
  'KETTLE',
  'LAMP',
  'CLOCK',
  'BENCH',
  'STOOL',
  'CHAIR',
  'TABLE',
  'SPOON',
  'FORK',
  'GLASS',
  'PLATE',
  'CANDLE',
  'MIRROR',
  'BRUSH',
  'BUCKET',
  // Materials & gems (16)
  'AMBER',
  'CORAL',
  'IVORY',
  'JADE',
  'OPAL',
  'QUARTZ',
  'SLATE',
  'BRASS',
  'COPPER',
  'IRON',
  'NICKEL',
  'SILVER',
  'VELVET',
  'LINEN',
  'COTTON',
  'DENIM',
  // Nature & places (16)
  'RIVER',
  'BROOK',
  'POND',
  'LAKE',
  'COAST',
  'CLIFF',
  'RIDGE',
  'HILL',
  'VALLEY',
  'MEADOW',
  'FOREST',
  'GARDEN',
  'ISLAND',
  'HARBOR',
  'BRIDGE',
  'TOWER',
  // Weather & sky (16)
  'CLOUD',
  'STORM',
  'FROST',
  'SNOW',
  'GUST',
  'BREEZE',
  'SPARK',
  'FLAME',
  'BLAZE',
  'COMET',
  'PLANET',
  'MOON',
  'ORBIT',
  'DAWN',
  'DUSK',
  'NOON',
  // Music, games & craft (16)
  'DRUM',
  'FLUTE',
  'HARP',
  'BANJO',
  'PIANO',
  'CELLO',
  'CHESS',
  'DARTS',
  'PUZZLE',
  'TICKET',
  'STAMP',
  'BADGE',
  'RIBBON',
  'BUTTON',
  'POCKET',
  'ZIPPER',
  // Travel & tools (16)
  'CABIN',
  'WAGON',
  'BOAT',
  'TRAM',
  'METRO',
  'ANCHOR',
  'HELMET',
  'TORCH',
  'MAGNET',
  'HAMMER',
  'RULER',
  'LADDER',
  'SHOVEL',
  'BASKET',
  'BARREL',
  'CRATE',
] as const;

const CODE_PATTERN = /^[A-Z]{3,12}-\d{2}$/;
const MIN_CODE_NUMBER = 10;
const CODE_NUMBER_RANGE = 90; // 10..99

function boundedIndex(value: number, length: number): number {
  const clamped = Number.isFinite(value) ? Math.min(Math.max(value, 0), 1 - Number.EPSILON) : 0;
  return Math.floor(clamped * length);
}

export function generateRoomCode(random: () => number = Math.random): string {
  const wordIndex = boundedIndex(random(), CODE_WORDS.length);
  const numberOffset = boundedIndex(random(), CODE_NUMBER_RANGE);
  const word = CODE_WORDS[wordIndex];
  const number = MIN_CODE_NUMBER + numberOffset;
  return `${word}-${String(number).padStart(2, '0')}`;
}

export function normalizeCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[\s_–—-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isValidCode(input: string): boolean {
  return CODE_PATTERN.test(normalizeCode(input));
}
