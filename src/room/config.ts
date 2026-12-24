import type { Item, Shelf } from '../types'

/* ------------------------------------------------------------------ */
/*  The room's vocabulary — everything here is pure, so the shell of   */
/*  the app can talk about the room without loading three.js           */
/* ------------------------------------------------------------------ */

export type Kind = Item['kind']

/** what each kind of shelf accepts, and how it is called in the panel */
export const SHELF_PLANS: Record<ShelfKind, { label: string; short: string; kinds: Kind[] }> = {
  books: { label: 'Books & comics', short: 'Books', kinds: ['Book', 'Comic'] },
  manga: { label: 'Manga', short: 'Manga', kinds: ['Manga'] },
  cinema: { label: 'Films & series', short: 'Films', kinds: ['Movie', 'TV Series', 'Anime'] },
  games: { label: 'Games', short: 'Games', kinds: ['Game'] },
  music: { label: 'Records', short: 'Records', kinds: ['Music Album'] },
  mixed: { label: 'Everything', short: 'Mixed', kinds: ['Book', 'Comic', 'Manga', 'Movie', 'TV Series', 'Anime', 'Game', 'Music Album'] },
  empty: { label: 'Empty', short: 'Empty', kinds: [] },
}

/* ------------------------------------------------------------------ */
/*  Room configuration                                                */
/* ------------------------------------------------------------------ */
export type Finish = 'walnut' | 'oak' | 'ash' | 'sage' | 'ink' | 'white' | 'mahogany' | 'birch' | 'teal' | 'terracotta' | 'navy' | 'blush'
export type CabinetStyle = 'classic' | 'open' | 'ladder' | 'floating'
export type BoardTone = 'match' | 'light' | 'white' | 'dark'
export type WallTone = 'plaster' | 'sage' | 'clay' | 'dusk' | 'linen' | 'olive' | 'plum'
export type LightMood = 'candle' | 'daylight' | 'evening'
export type Arrangement = 'airy' | 'collected'
export type BookOrder = 'mixed' | 'colour' | 'height'
export type SideArt = 'none' | 'posters' | 'stickers'
export type SideProp = 'none' | 'plant' | 'lamp' | 'stack' | 'crate' | 'stool' | 'armchair' | 'wingback' | 'sideTable' | 'globe' | 'clock' | 'pouf'
export type SceneMode = 'room' | 'wall'
/** what the trees outside are doing; 'date' lets the calendar decide */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export type SeasonChoice = Season | 'date'

/** a thin warm strip under each compartment: off, only after dark, or always */
export type ShelfGlow = 'off' | 'auto' | 'on'
/** whether every spine is the same slab, or a book looks like its own volume */
export type BookShape = 'even' | 'true'
/** how many books are lying flat at the end of a shelf */
export type StackMode = 'off' | 'few' | 'many'
/** how tall a book is, as a class — a pocket paperback next to a tall art book */
export type BookFormat = 'pocket' | 'standard' | 'tall'
/** what is in the cup on the little table */
export type Drink = 'coffee' | 'tea' | 'cocoa'
/** the four little things you can leave wherever you like */
export type SmallItem = 'mug' | 'vase' | 'photo' | 'notebook'
/** a quiet 25/5 rhythm, kept with the room so it travels with the export */
export type FocusConfig = {
  work: number
  rest: number
  dim: boolean
  duck: boolean
  bell: boolean
  sessions: number
}

/** the little things that stand in front of the books */
export const FIGURE_VARIANTS = ['chibi', 'robot', 'cat', 'astro', 'totem', 'plush', 'dino', 'ghost', 'mushroom', 'rocket', 'bird', 'chess'] as const
export type FigureVariant = (typeof FIGURE_VARIANTS)[number]
export const FIGURE_LABELS: Record<FigureVariant, string> = {
  chibi: 'Chibi', robot: 'Robot', cat: 'Cat', astro: 'Astronaut', totem: 'Totem', plush: 'Plush',
  dino: 'Dinosaur', ghost: 'Ghost', mushroom: 'Mushroom', rocket: 'Rocket', bird: 'Bird', chess: 'Chess',
}
export type FigureChoice = FigureVariant | 'auto'
/** what a single compartment holds — every shelf is set on its own */
export type ShelfKind = 'books' | 'manga' | 'cinema' | 'games' | 'music' | 'mixed' | 'empty'

/** one physical case — the pair is configured independently */
export type Cabinet = {
  style: CabinetStyle
  finish: Finish
  board: BoardTone
  /** vertical scale, 1 = the original 2.6 m carcass */
  height: number
  /** compartments in this case, 3 to 5 */
  compartments: number
}

export const DEFAULT_CABINET: Cabinet = {
  style: 'classic',
  finish: 'walnut',
  board: 'match',
  height: 1,
  compartments: 5,
}

export const MAX_COMPARTMENTS = 5

export type RoomConfig = {
  /** how many cases stand side by side */
  cabinets: 1 | 2
  caseA: Cabinet
  caseB: Cabinet
  wall: WallTone
  light: LightMood
  arrangement: Arrangement
  order: BookOrder
  scene: SceneMode
  /** which of your shelves stands in each bay: a shelf id, '' for the rest of the library, 'none' for an empty bay */
  bays: string[]
  /** legacy: what sits on each of the ten compartments, used only when no shelves exist */
  shelves: ShelfKind[]
  /** figurines per compartment, bottom shelf first, ten entries */
  figurines: number[]
  /** a chosen figure per bay, or 'auto' to let the shelf pick; ten entries */
  figureVariants: FigureChoice[]
  sideArt: SideArt
  leftProp: SideProp
  rightProp: SideProp
  /** how far each side property has been dragged from its place: [x, z] */
  propShifts: { left: [number, number]; right: [number, number] }
  /** a cat asleep on the rug */
  cat: boolean
  /** fewer effects and no drifting — for older machines, or for a quieter room */
  calm: boolean
  /** an hour to live in; null follows the clock on the wall */
  hour: number | null
  /** the season outside, or 'date' for the real one */
  season: SeasonChoice
  /** the warm strip under the shelves */
  shelfGlow: ShelfGlow
  /** every book keeps its own thickness and height, read from the volume */
  bookShapes: BookShape
  /** books lying in a pile at the end of a shelf */
  bookStacks: StackMode
  /** bays turned into a face-out display, bottom shelf first, ten entries */
  faceOut: boolean[]
  /** how many covers a display bay shows, 3 to 5 */
  faceOutCount: number
  /** the cup on the little table */
  drink: Drink
  /** steam above the cup, and a fuller breath in the morning */
  steam: boolean
  morningSteam: boolean
  /** the little things on the table and the sill can be moved by hand */
  itemsMovable: boolean
  /** where each little thing stands, as [x, z] from its place */
  itemShifts: Record<SmallItem, [number, number]>
  /** the cat leaves fading paw prints when you pet her */
  pawPrints: boolean
  /** seconds a paw print stays on the rug */
  pawFade: number
  /** the focus timer and how it changes the room */
  focus: FocusConfig
}


export const DEFAULT_ROOM: RoomConfig = {
  cabinets: 1,
  caseA: { ...DEFAULT_CABINET },
  caseB: { ...DEFAULT_CABINET },
  wall: 'plaster',
  light: 'candle',
  arrangement: 'collected',
  order: 'mixed',
  scene: 'room',
  bays: [],
  shelves: [
    'games', 'cinema', 'books', 'manga', 'music',
    'books', 'manga', 'manga', 'cinema', 'music',
  ],
  figurines: [1, 2, 1, 2, 1, 1, 1, 2, 1, 1],
  figureVariants: Array(10).fill('auto'),
  sideArt: 'posters',
  leftProp: 'stool',
  rightProp: 'lamp',
  propShifts: { left: [0, 0], right: [0, 0] },
  cat: true,
  calm: false,
  hour: null,
  season: 'date',
  shelfGlow: 'auto',
  bookShapes: 'true',
  bookStacks: 'few',
  /* the middle shelf of the first case opens its covers, so the idea is visible at once */
  faceOut: [false, false, true, false, false, false, false, false, false, false],
  faceOutCount: 4,
  drink: 'coffee',
  steam: true,
  morningSteam: true,
  itemsMovable: true,
  itemShifts: { mug: [0, 0], vase: [0, 0], photo: [0, 0], notebook: [0, 0] },
  pawPrints: true,
  pawFade: 24,
  focus: { work: 25, rest: 5, dim: true, duck: true, bell: true, sessions: 0 },
}

export type Preset = { id: string; label: string; note: string; config: RoomConfig }

/** ready-made rooms — a starting point, not a lock-in */
export const PRESETS: Preset[] = [
  {
    id: 'walnut',
    label: 'Warm walnut',
    note: 'Candlelight, posters, one classic case',
    config: DEFAULT_ROOM,
  },
  {
    id: 'white',
    label: 'White minimal',
    note: 'Daylight, floating boards, two low cases',
    config: {
      ...DEFAULT_ROOM,
      cabinets: 2,
      caseA: { style: 'floating', finish: 'white', board: 'white', height: 1.02, compartments: 5 },
      caseB: { style: 'floating', finish: 'white', board: 'white', height: 0.9, compartments: 4 },
      wall: 'sage',
      light: 'daylight',
      arrangement: 'airy',
      sideArt: 'none',
      leftProp: 'plant',
      rightProp: 'none',
    },
  },
  {
    id: 'study',
    label: 'Dark study',
    note: 'Ink cases, evening light, packed shelves',
    config: {
      ...DEFAULT_ROOM,
      cabinets: 2,
      caseA: { style: 'classic', finish: 'ink', board: 'dark', height: 1.1, compartments: 5 },
      caseB: { style: 'classic', finish: 'ink', board: 'dark', height: 1.1, compartments: 5 },
      wall: 'dusk',
      light: 'evening',
      sideArt: 'none',
      leftProp: 'lamp',
      rightProp: 'stack',
    },
  },
  {
    id: 'nook',
    label: 'Reading nook',
    note: 'Teal case, armchair, a chair-side table',
    config: {
      ...DEFAULT_ROOM,
      caseA: { style: 'classic', finish: 'teal', board: 'light', height: 0.96, compartments: 5 },
      wall: 'linen',
      light: 'evening',
      arrangement: 'airy',
      sideArt: 'posters',
      leftProp: 'armchair',
      rightProp: 'sideTable',
      propShifts: { left: [0.1, 0.55], right: [-0.1, 0.35] },
    },
  },
  {
    id: 'atelier',
    label: 'Little atelier',
    note: 'Blush and birch, a wingback and a globe',
    config: {
      ...DEFAULT_ROOM,
      caseA: { style: 'classic', finish: 'blush', board: 'white', height: 1.04, compartments: 5 },
      wall: 'plum',
      light: 'daylight',
      sideArt: 'stickers',
      leftProp: 'wingback',
      rightProp: 'globe',
      figurines: [2, 1, 2, 2, 1, 2, 1, 2, 1, 2],
      figureVariants: Array(10).fill('auto').map((v, i) => (i % 3 === 0 ? 'mushroom' : v)) as FigureChoice[],
    },
  },
  {
    id: 'studio',
    label: 'Open studio',
    note: 'Oak frames, one tall case and one short',
    config: {
      ...DEFAULT_ROOM,
      cabinets: 2,
      caseA: { style: 'open', finish: 'oak', board: 'light', height: 1.06, compartments: 5 },
      caseB: { style: 'open', finish: 'ash', board: 'light', height: 0.84, compartments: 3 },
      wall: 'clay',
      light: 'daylight',
      sideArt: 'stickers',
      leftProp: 'crate',
      rightProp: 'stool',
    },
  },
]

/**
 * Ready-made ways to fill the cases — bottom shelf first, up to ten bays.
 * A shelf set only touches what goes where, never the furniture itself.
 */
export type ShelfSet = {
  id: string
  label: string
  note: string
  /** which of your shelves stand in the ten bays, and in what order */
  bays: (named: Shelf[], items: Item[]) => string[]
}

/** how a shelf reads, judged by what actually stands on it */
export function planForItems(list: Item[]): ShelfKind {
  if (!list.length) return 'empty'
  const tally = new Map<ShelfKind, number>()
  list.forEach((item) => {
    const plan = PLAN_FOR_KIND[item.kind]
    if (plan) tally.set(plan, (tally.get(plan) ?? 0) + 1)
  })
  const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]
  if (!best) return 'mixed'
  return best[1] / list.length > 0.5 ? best[0] : 'mixed'
}

/** shelves whose kind you asked for first, the rest after them */
function preferOrder(named: Shelf[], items: Item[], prefer: ShelfKind[]) {
  const byId = new Map(items.map((item) => [item.id, item]))
  const rank = (shelf: Shelf) => {
    const list = shelf.ids.map((id) => byId.get(id)).filter(Boolean) as Item[]
    const at = prefer.indexOf(planForItems(list))
    return at < 0 ? prefer.length : at
  }
  return [...named].sort((a, b) => rank(a) - rank(b)).map((shelf) => shelf.id)
}

export const SHELF_SETS: ShelfSet[] = [
  {
    id: 'all',
    label: 'Every shelf',
    note: 'Your shelves, in the order you keep them',
    bays: (named) => named.map((shelf) => shelf.id),
  },
  {
    id: 'reading',
    label: 'Reading room',
    note: 'Books and manga first, the rest after',
    bays: (named, items) => preferOrder(named, items, ['books', 'manga']),
  },
  {
    id: 'media',
    label: 'Media wall',
    note: 'Films, games and records first',
    bays: (named, items) => preferOrder(named, items, ['cinema', 'games', 'music']),
  },
  {
    id: 'display',
    label: 'Display',
    note: 'A shelf, then an open bay',
    bays: (named) => named.slice(0, MAX_COMPARTMENTS).flatMap((shelf) => [shelf.id, 'none']),
  },
]

export const FINISHES: Record<Finish, { label: string; base: string; dark: string; light: string; back: string }> = {
  walnut: { label: 'Walnut', base: '#6a4830', dark: '#3e2819', light: '#8f6441', back: '#4a3122' },
  oak: { label: 'Oak', base: '#a97845', dark: '#7c532d', light: '#c99a63', back: '#7d5736' },
  ash: { label: 'Ash', base: '#d9cbb4', dark: '#b7a58a', light: '#efe4d0', back: '#c3b198' },
  white: { label: 'White', base: '#ece7dd', dark: '#c6bfb1', light: '#fbf8f2', back: '#ded8cb' },
  sage: { label: 'Sage', base: '#7d8b74', dark: '#5a6753', light: '#9daa93', back: '#66735e' },
  ink: { label: 'Ink', base: '#3d3c39', dark: '#232221', light: '#57544f', back: '#2c2b29' },
  mahogany: { label: 'Mahogany', base: '#7a3f34', dark: '#4a241e', light: '#a1604d', back: '#542924' },
  birch: { label: 'Birch', base: '#e5d7b8', dark: '#bfae8b', light: '#f6edda', back: '#cdbb99' },
  teal: { label: 'Teal', base: '#3d6b69', dark: '#284947', light: '#5d8c88', back: '#305452' },
  terracotta: { label: 'Terracotta', base: '#b4694c', dark: '#82432e', light: '#d18a68', back: '#8d4c35' },
  navy: { label: 'Navy', base: '#33445b', dark: '#202c3d', light: '#4d617c', back: '#273547' },
  blush: { label: 'Blush', base: '#d4a49a', dark: '#a87970', light: '#e9c9c1', back: '#b98a81' },
}

export const STYLES: Record<CabinetStyle, { label: string; note: string }> = {
  classic: { label: 'Classic case', note: 'Closed carcass, crown moulding, solid back' },
  open: { label: 'Open frame', note: 'Thin posts, no back panel, floating boards' },
  ladder: { label: 'Ladder', note: 'Rails lean on the wall, boards ride them' },
  floating: { label: 'Floating', note: 'Wall-hung boards, no frame at all' },
}

export const BOARDS: Record<BoardTone, { label: string }> = {
  match: { label: 'Match' },
  light: { label: 'Bleached' },
  white: { label: 'White' },
  dark: { label: 'Deep' },
}

export const ORDERS: Record<BookOrder, { label: string }> = {
  mixed: { label: 'Mixed' },
  colour: { label: 'By colour' },
  height: { label: 'By height' },
}

export const SIDE_ART: Record<SideArt, { label: string }> = {
  none: { label: 'Bare' },
  posters: { label: 'Posters' },
  stickers: { label: 'Stickers' },
}

export const PROPS: Record<SideProp, { label: string; note: string }> = {
  none: { label: 'Empty', note: 'Nothing beside the case.' },
  plant: { label: 'Plant', note: 'A tall leafy plant.' },
  lamp: { label: 'Lamp', note: 'A warm floor lamp.' },
  stack: { label: 'Books', note: 'A stack of books.' },
  crate: { label: 'Records', note: 'A crate of records.' },
  stool: { label: 'Stool', note: 'A low wooden stool.' },
  armchair: { label: 'Armchair', note: 'A soft reading chair, ready to sink into.' },
  wingback: { label: 'Wingback', note: 'A high-backed chair for long evenings.' },
  sideTable: { label: 'Side table', note: 'A little table for a cup and a book.' },
  globe: { label: 'Globe', note: 'Somewhere else, on a stand.' },
  clock: { label: 'Clock', note: 'The time, if you look up.' },
  pouf: { label: 'Pouf', note: 'A soft spot to put your feet up.' },
}

export const SHELF_GLOW: Record<ShelfGlow, { label: string; note: string }> = {
  off: { label: 'Off', note: 'No strip under the boards.' },
  auto: { label: 'At night', note: 'The strip wakes up when the room gets dark.' },
  on: { label: 'Always', note: 'A warm line under every compartment.' },
}

export const BOOK_SHAPES: Record<BookShape, { label: string; note: string }> = {
  even: { label: 'Even spines', note: 'Every spine the same slab, whatever the book.' },
  true: { label: 'Real shapes', note: 'Thickness from the page count, height from the format, a soft cover for the thin ones.' },
}

export const STACKS: Record<StackMode, { label: string; note: string }> = {
  off: { label: 'Upright', note: 'Everything stands. The shelf reads as a row.' },
  few: { label: 'A few', note: 'A short pile lies at the end of a shelf.' },
  many: { label: 'Piles', note: 'Longer piles, so the row breaks in more than one place.' },
}

/** a face-out bay shows this many covers unless the room says otherwise */
export const FACE_OUT_COUNTS = [3, 4, 5] as const

/**
 * The last number in "412 / 604" — how long the book actually is. A chapter
 * count reads the same way, so manga works too.
 */
export function pagesOf(item: Item): number | null {
  const numbers = String(item.pages ?? '').match(/\d[\d\s]*/g)
  if (!numbers?.length) return null
  const total = Number(numbers[numbers.length - 1].replace(/\s/g, ''))
  return Number.isFinite(total) && total > 0 ? total : null
}

/** a book's height class, read from its id so it never changes between visits */
export function formatOf(item: Item): BookFormat {
  const bucket = hashOf(item.id + item.kind) % 10
  if (bucket < 3) return 'pocket'
  if (bucket > 7) return 'tall'
  return 'standard'
}

/** how much a format adds to the base height of a book */
export const FORMAT_SCALE: Record<BookFormat, number> = { pocket: 0.87, standard: 1, tall: 1.09 }

/**
 * How thick a volume is, from the page count: a 120-page pamphlet is a slip,
 * a 700-page doorstop is a brick. Null when the kind has no pages to read.
 */
export function thicknessOf(item: Item): number | null {
  if (item.kind !== 'Book' && item.kind !== 'Manga' && item.kind !== 'Comic') return null
  const pages = pagesOf(item)
  if (pages === null) return null
  return Math.max(0.015, Math.min(0.064, 0.013 + pages * 0.000078))
}

/** a thin volume is a soft cover — it bends, it does not have boards */
export function isSoftCover(item: Item): boolean {
  if (item.kind === 'Comic') return true
  const thickness = thicknessOf(item)
  if (thickness !== null) return thickness <= 0.03
  return hashOf(item.id + 'cover') % 3 === 0
}

/**
 * How many books lie in a pile at the end of a shelf. A short shelf gets a
 * short pile; the room never hides more than it shows.
 */
export function pileSize(mode: StackMode, total: number): number {
  if (mode === 'off') return 0
  if (mode === 'few') return total < 6 ? 0 : Math.min(4, Math.max(2, Math.round(total / 6)))
  return total < 5 ? 0 : Math.min(6, Math.max(3, Math.round(total / 4)))
}

/** the covers a display bay shows: the best rated first, then the order they came in */
export function faceOutPicks(items: Item[], count: number): Item[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (b.item.rating - a.item.rating) || (a.index - b.index))
    .slice(0, Math.max(0, count))
    .map((entry) => entry.item)
}

export const DRINKS: Record<Drink, { label: string; color: string; note: string }> = {
  coffee: { label: 'Coffee', color: '#4a2d20', note: 'Dark, with a strong breath of steam.' },
  tea: { label: 'Tea', color: '#a86b32', note: 'Amber and a little lighter.' },
  cocoa: { label: 'Cocoa', color: '#6a4030', note: 'Thick and almost opaque.' },
}

export const SMALL_ITEMS: Record<SmallItem, { label: string; place: string }> = {
  mug: { label: 'Cup', place: 'the little table' },
  vase: { label: 'Vase', place: 'the window sill' },
  photo: { label: 'Photograph', place: 'the window sill' },
  notebook: { label: 'Notebook', place: 'the little table' },
}

export const SMALL_ITEM_KEYS = Object.keys(SMALL_ITEMS) as SmallItem[]
/** how far a little thing may travel from its place before it stops */
export const SMALL_ITEM_LIMIT = { x: 0.52, z: 0.36 }

const hasOwn = (object: object, key: PropertyKey): boolean => Object.prototype.hasOwnProperty.call(object, key)

/** merge a stored config with the defaults so older saves keep working */
export function normalizeRoom(raw: unknown): RoomConfig {
  const stored = (raw && typeof raw === 'object' ? raw : {}) as Partial<RoomConfig> & Partial<Cabinet>
  const merged = { ...DEFAULT_ROOM, ...stored }
  if (typeof merged.wall !== 'string' || !hasOwn(WALLS, merged.wall)) merged.wall = DEFAULT_ROOM.wall
  if (typeof merged.light !== 'string' || !hasOwn(LIGHTS, merged.light)) merged.light = DEFAULT_ROOM.light
  if (merged.arrangement !== 'airy' && merged.arrangement !== 'collected') merged.arrangement = DEFAULT_ROOM.arrangement
  if (merged.scene !== 'room' && merged.scene !== 'wall') merged.scene = DEFAULT_ROOM.scene

  /* older saves kept one style/finish/board for the whole room */
  const legacy: Partial<Cabinet> = { style: stored.style, finish: stored.finish, board: stored.board }
  const readCabinet = (value: unknown, fallback: Cabinet): Cabinet => {
    const given = (value && typeof value === 'object' ? value : {}) as Partial<Cabinet>
    const next = { ...fallback, ...(value ? {} : legacy), ...given } as Cabinet
    if (typeof next.style !== 'string' || !hasOwn(STYLES, next.style)) next.style = fallback.style
    if (typeof next.finish !== 'string' || !hasOwn(FINISHES, next.finish)) next.finish = fallback.finish
    if (typeof next.board !== 'string' || !hasOwn(BOARDS, next.board)) next.board = fallback.board
    const readNumber = (value: unknown, fallbackValue: number) => {
      if (value === null || value === undefined || value === '') return fallbackValue
      const parsed = Number(value)
      return Number.isFinite(parsed) ? parsed : fallbackValue
    }
    next.height = Math.min(1.14, Math.max(0.78, readNumber(next.height, fallback.height)))
    next.compartments = Math.min(MAX_COMPARTMENTS, Math.max(3, Math.round(readNumber(next.compartments, fallback.compartments))))
    return next
  }
  merged.caseA = readCabinet(stored.caseA, DEFAULT_ROOM.caseA)
  merged.caseB = readCabinet(stored.caseB, DEFAULT_ROOM.caseB)
  const figs = Array.isArray(merged.figurines) ? merged.figurines : []
  merged.figurines = Array.from({ length: 10 }, (_, i) => {
    const value = Number(figs[i] ?? figs[i - 5])
    return Number.isFinite(value) ? Math.max(0, Math.min(3, Math.round(value))) : DEFAULT_ROOM.figurines[i]
  })
  const choices = Array.isArray(merged.figureVariants) ? merged.figureVariants : []
  merged.figureVariants = Array.from({ length: 10 }, (_, i) => {
    const value = choices[i]
    return value === 'auto' || (typeof value === 'string' && FIGURE_VARIANTS.includes(value as FigureVariant))
      ? (value as FigureChoice)
      : DEFAULT_ROOM.figureVariants[i]
  })
  const readShift = (value: unknown, fallback: [number, number]): [number, number] => {
    const pair = Array.isArray(value) ? value : []
    const clamp = (raw: unknown, limit: number, base: number) => {
      const n = Number(raw)
      return Number.isFinite(n) ? Math.max(-limit, Math.min(limit, Math.round(n * 100) / 100)) : base
    }
    return [clamp(pair[0], 1.1, fallback[0]), clamp(pair[1], 1.3, fallback[1])]
  }
  const shifts = (merged.propShifts && typeof merged.propShifts === 'object' ? merged.propShifts : {}) as Partial<RoomConfig['propShifts']>
  merged.propShifts = {
    left: readShift(shifts.left, DEFAULT_ROOM.propShifts.left),
    right: readShift(shifts.right, DEFAULT_ROOM.propShifts.right),
  }
  const bays = Array.isArray(merged.bays) ? merged.bays : []
  merged.bays = bays.filter((id) => typeof id === 'string').slice(0, 10)
  const plans = Array.isArray(merged.shelves) ? merged.shelves : []
  merged.shelves = Array.from({ length: 10 }, (_, i) => {
    const value = plans[i] as ShelfKind
    return typeof value === 'string' && hasOwn(SHELF_PLANS, value) ? value : DEFAULT_ROOM.shelves[i]
  })
  merged.cat = merged.cat !== false
  merged.calm = merged.calm === true
  merged.hour = typeof merged.hour === 'number' && Number.isFinite(merged.hour) && merged.hour >= 0 && merged.hour < 24
    ? merged.hour : null
  merged.season = merged.season === 'spring' || merged.season === 'summer' || merged.season === 'autumn' ||
    merged.season === 'winter' ? merged.season : 'date'
  if (typeof merged.sideArt !== 'string' || !hasOwn(SIDE_ART, merged.sideArt)) merged.sideArt = DEFAULT_ROOM.sideArt
  if (typeof merged.leftProp !== 'string' || !hasOwn(PROPS, merged.leftProp)) merged.leftProp = DEFAULT_ROOM.leftProp
  if (typeof merged.rightProp !== 'string' || !hasOwn(PROPS, merged.rightProp)) merged.rightProp = DEFAULT_ROOM.rightProp
  if (typeof merged.order !== 'string' || !hasOwn(ORDERS, merged.order)) merged.order = DEFAULT_ROOM.order
  const readFlag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)
  merged.cat = readFlag(merged.cat, DEFAULT_ROOM.cat)
  merged.calm = readFlag(merged.calm, DEFAULT_ROOM.calm)
  merged.cabinets = merged.cabinets === 2 ? 2 : 1
  if (typeof merged.shelfGlow !== 'string' || !hasOwn(SHELF_GLOW, merged.shelfGlow)) merged.shelfGlow = DEFAULT_ROOM.shelfGlow
  if (typeof merged.drink !== 'string' || !hasOwn(DRINKS, merged.drink)) merged.drink = DEFAULT_ROOM.drink
  merged.steam = readFlag(merged.steam, DEFAULT_ROOM.steam)
  merged.morningSteam = readFlag(merged.morningSteam, DEFAULT_ROOM.morningSteam)
  merged.itemsMovable = readFlag(merged.itemsMovable, DEFAULT_ROOM.itemsMovable)
  const numberIn = (value: unknown, fallback: number, min: number, max: number) => {
    if (value === null || value === undefined || value === '') return fallback
    const n = Number(value)
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n * 10) / 10)) : fallback
  }
  const smallShifts = (merged.itemShifts && typeof merged.itemShifts === 'object' ? merged.itemShifts : {}) as Partial<RoomConfig['itemShifts']>
  merged.itemShifts = Object.fromEntries(SMALL_ITEM_KEYS.map((key) => {
    const pair = Array.isArray(smallShifts[key]) ? smallShifts[key]! : [0, 0]
    return [key, [
      numberIn(pair[0], 0, -SMALL_ITEM_LIMIT.x, SMALL_ITEM_LIMIT.x),
      numberIn(pair[1], 0, -SMALL_ITEM_LIMIT.z, SMALL_ITEM_LIMIT.z),
    ] as [number, number]]
  })) as RoomConfig['itemShifts']
  merged.pawPrints = readFlag(merged.pawPrints, DEFAULT_ROOM.pawPrints)
  merged.pawFade = numberIn(merged.pawFade, DEFAULT_ROOM.pawFade, 8, 60)
  if (typeof merged.bookShapes !== 'string' || !hasOwn(BOOK_SHAPES, merged.bookShapes)) merged.bookShapes = DEFAULT_ROOM.bookShapes
  if (typeof merged.bookStacks !== 'string' || !hasOwn(STACKS, merged.bookStacks)) merged.bookStacks = DEFAULT_ROOM.bookStacks
  const faceOut = Array.isArray(merged.faceOut) ? merged.faceOut : []
  merged.faceOut = Array.from({ length: 10 }, (_, i) => faceOut[i] === true)
  merged.faceOutCount = Math.round(numberIn(merged.faceOutCount, DEFAULT_ROOM.faceOutCount, 3, 5))
  const focus = (merged.focus && typeof merged.focus === 'object' ? merged.focus : {}) as Partial<FocusConfig>
  merged.focus = {
    work: Math.round(numberIn(focus.work, DEFAULT_ROOM.focus.work, 5, 90)),
    rest: Math.round(numberIn(focus.rest, DEFAULT_ROOM.focus.rest, 1, 30)),
    dim: readFlag(focus.dim, DEFAULT_ROOM.focus.dim),
    duck: readFlag(focus.duck, DEFAULT_ROOM.focus.duck),
    bell: readFlag(focus.bell, DEFAULT_ROOM.focus.bell),
    sessions: Math.max(0, Math.round(numberIn(focus.sessions, 0, 0, 100000))),
  }
  return merged
}

export const WALLS: Record<WallTone, { label: string; color: string; accent: string }> = {
  plaster: { label: 'Warm plaster', color: '#e9dfd0', accent: '#f6efe3' },
  sage: { label: 'Sage', color: '#ccd6c5', accent: '#dfe7d9' },
  clay: { label: 'Clay', color: '#e2c7b5', accent: '#f0dccd' },
  dusk: { label: 'Dusk blue', color: '#bcc7d1', accent: '#d3dce3' },
  linen: { label: 'Linen', color: '#e8e2d6', accent: '#f4efe5' },
  olive: { label: 'Olive', color: '#b9c0a3', accent: '#d1d7be' },
  plum: { label: 'Plum haze', color: '#c9b8c4', accent: '#ded0d9' },
}

export const LIGHTS: Record<
  LightMood,
  { label: string; key: string; keyI: number; amb: number; fill: string; fillI: number; lamp: string; lampI: number }
> = {
  candle: { label: 'Candlelight', key: '#ffd9ab', keyI: 1.05, amb: 0.46, fill: '#ffb27a', fillI: 2.6, lamp: '#ffb877', lampI: 2.8 },
  daylight: { label: 'Daylight', key: '#fff5e4', keyI: 2.1, amb: 0.7, fill: '#d7e6ff', fillI: 1.6, lamp: '#ffe8c4', lampI: 1.1 },
  evening: { label: 'Late evening', key: '#ffbf8d', keyI: 0.55, amb: 0.2, fill: '#8d9ac4', fillI: 1.4, lamp: '#ff9f5e', lampI: 3.2 },
}

/** what the window is showing: an afternoon, a golden hour, or the middle of the night */
export type SkyMood = 'day' | 'dusk' | 'night'

export const SKY_FOR_LIGHT: Record<LightMood, SkyMood> = {
  daylight: 'day',
  candle: 'dusk',
  evening: 'night',
}

export function skyFor(light: LightMood): SkyMood {
  return SKY_FOR_LIGHT[light] ?? 'dusk'
}

/** the season that belongs to a month — meteorological, not astronomical */
export function seasonForDate(date = new Date()): Season {
  const month = date.getMonth()
  if (month >= 2 && month <= 4) return 'spring'
  if (month >= 5 && month <= 7) return 'summer'
  if (month >= 8 && month <= 10) return 'autumn'
  return 'winter'
}

export function seasonFor(choice: SeasonChoice, date = new Date()): Season {
  return choice === 'date' ? seasonForDate(date) : choice
}

/** null means the room keeps real time; a number is the hour the visitor chose */
export function hourFor(value: number | null, now = new Date()): number {
  if (value === null || !Number.isFinite(value)) {
    const h = now.getHours() + now.getMinutes() / 60
    return Number.isFinite(h) ? h : 12
  }
  return ((value % 24) + 24) % 24
}

function mixHex(a: string, b: string, t: number): string {
  const ca = parseInt(a.slice(1), 16)
  const cb = parseInt(b.slice(1), 16)
  const channel = (shift: number) => Math.round(((ca >> shift) & 255) * (1 - t) + ((cb >> shift) & 255) * t)
  return '#' + [channel(16), channel(8), channel(0)].map((v) => v.toString(16).padStart(2, '0')).join('')
}

type LightValue = (typeof LIGHTS)[LightMood]
const HOUR_LIGHT: { hour: number; mood: LightMood }[] = [
  { hour: 0, mood: 'evening' }, { hour: 5, mood: 'evening' },
  { hour: 7, mood: 'daylight' }, { hour: 15, mood: 'daylight' },
  { hour: 18, mood: 'candle' }, { hour: 20, mood: 'candle' },
  { hour: 21.5, mood: 'evening' }, { hour: 24, mood: 'evening' },
]

/** light is interpolated between the three moods, so a scrubbed hour never jumps */
export function lightAtHour(hour: number): LightValue {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12
  let i = HOUR_LIGHT.length - 2
  for (let k = 0; k < HOUR_LIGHT.length - 1; k++) {
    if (h >= HOUR_LIGHT[k].hour && h < HOUR_LIGHT[k + 1].hour) { i = k; break }
  }
  const a = HOUR_LIGHT[i], b = HOUR_LIGHT[i + 1]
  const t = Math.max(0, Math.min(1, (h - a.hour) / (b.hour - a.hour)))
  const from = LIGHTS[a.mood], to = LIGHTS[b.mood]
  const mix = (key: 'keyI' | 'amb' | 'fillI' | 'lampI') => from[key] * (1 - t) + to[key] * t
  return {
    label: t < 0.5 ? from.label : to.label,
    key: mixHex(from.key, to.key, t), keyI: mix('keyI'), amb: mix('amb'),
    fill: mixHex(from.fill, to.fill, t), fillI: mix('fillI'),
    lamp: mixHex(from.lamp, to.lamp, t), lampI: mix('lampI'),
  }
}

const HOUR_SKY: { hour: number; mood: SkyMood }[] = [
  { hour: 0, mood: 'night' }, { hour: 5, mood: 'night' },
  { hour: 7, mood: 'day' }, { hour: 15, mood: 'day' },
  { hour: 18, mood: 'dusk' }, { hour: 20, mood: 'dusk' },
  { hour: 21.5, mood: 'night' }, { hour: 24, mood: 'night' },
]

/** two skies and a crossfade, so dawn and dusk are a gradual change */
export function skyAtHour(hour: number): [SkyMood, SkyMood, number] {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12
  let i = HOUR_SKY.length - 2
  for (let k = 0; k < HOUR_SKY.length - 1; k++) {
    if (h >= HOUR_SKY[k].hour && h < HOUR_SKY[k + 1].hour) { i = k; break }
  }
  const a = HOUR_SKY[i], b = HOUR_SKY[i + 1]
  if (a.mood === b.mood) return [a.mood, b.mood, 0]
  return [a.mood, b.mood, Math.max(0, Math.min(1, (h - a.hour) / (b.hour - a.hour)))]
}

/** the shelf strip only comes on once the sky has gone past day */
export function glowAtHour(hour: number): boolean {
  const [from, to, blend] = skyAtHour(hour)
  return (blend > 0.5 ? to : from) !== 'day'
}

/** the cup breathes a little more over breakfast */
export function isMorning(hour: number): boolean {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 12
  return h >= 6 && h < 10
}

/** the three newest pieces lend their spine colours to the room */
export function accentColors(items: Item[], count = 3): string[] {
  return items.map((item) => item.color).filter((color) => /^#[0-9a-f]{6}$/i.test(color)).slice(0, count)
}

/**
 * The light that suits the hour on the wall clock. Before five in the afternoon
 * the room is lit by the window; until eight it is the golden hour; after that
 * the lamp does the work.
 */
export function moodForHour(hour: number): LightMood {
  const h = Number.isFinite(hour) ? ((Math.floor(hour) % 24) + 24) % 24 : 12
  if (h >= 5 && h < 16) return 'daylight'
  if (h >= 16 && h < 20) return 'candle'
  return 'evening'
}

/* ------------------------------------------------------------------ */
/*  Procedural textures                                               */
/* ------------------------------------------------------------------ */
/** the nav entry on the site, mapped to the shelf that should glow */
/** the plan a section of the site used to point at, kept for rooms with no shelves of their own */
export const ACTIVE_PLAN: Record<string, ShelfKind> = {
  bookshelf: 'books',
  'manga-shelf': 'manga',
  cinema: 'cinema',
  games: 'games',
  music: 'music',
}

/** which bay a kind naturally belongs to */
export const PLAN_FOR_KIND: Record<string, ShelfKind> = {
  Book: 'books',
  Comic: 'books',
  Manga: 'manga',
  Movie: 'cinema',
  'TV Series': 'cinema',
  Anime: 'cinema',
  Game: 'games',
  'Music Album': 'music',
}

/** which shelf stands in each bay: what you picked, else your shelves in order */
export function bayAssignments(config: RoomConfig, named: Shelf[], total: number) {
  const stored = Array.isArray(config.bays) ? config.bays : []
  return Array.from({ length: total }, (_, i) => (i < stored.length ? stored[i] : (named[i]?.id ?? '')))
}

/**
 * What every bay ends up holding, once the rest of the library has been shared out.
 * A bay with a shelf of its own shows that shelf and nothing else; only the bays
 * kept for the rest of the library take what no shelf claims.
 */
function planShelves(plans: ShelfKind[], items: Item[], claimed: Set<string>, own: Item[][], rest: boolean[]) {
  const used = new Set(claimed)
  return plans.map((plan, index) => {
    if (plan === 'empty') return []
    if (!rest[index]) return [...(own[index] ?? [])]
    const picked: Item[] = []
    SHELF_PLANS[plan].kinds.forEach((kind) => {
      const later = plans.reduce(
        (count, next, at) => (at >= index && rest[at] && SHELF_PLANS[next].kinds.includes(kind) ? count + 1 : count),
        0,
      )
      if (!later) return
      const pool = items.filter((item) => item.kind === kind && !used.has(item.id))
      const take = Math.ceil(pool.length / later)
      pool.slice(0, take).forEach((item) => {
        used.add(item.id)
        picked.push(item)
      })
    })
    return picked
  })
}

export function layoutOf(config: RoomConfig, items: Item[], named: Shelf[] = []) {
  const cases = config.cabinets === 2 ? [config.caseA, config.caseB] : [config.caseA]
  const total = cases.reduce((sum, cab) => sum + cab.compartments, 0)

  /* legacy shape: bays were set kind by kind, with no shelves behind them */
  const legacy: ShelfKind[] = []
  cases.forEach((cab, index) => {
    legacy.push(...config.shelves.slice(index * MAX_COMPARTMENTS, index * MAX_COMPARTMENTS + cab.compartments))
  })

  const byId = new Map(items.map((item) => [item.id, item]))
  const assigned = named.length ? bayAssignments(config, named, total) : []
  const own: Item[][] = []
  /* bays kept for the rest of the library: no shelf, and not deliberately empty */
  const rest: boolean[] = []
  const claimed = new Set<string>()
  const plans: ShelfKind[] = []

  for (let i = 0; i < total; i++) {
    const shelf = named.find((entry) => entry.id === assigned[i])
    const list = shelf ? (shelf.ids.map((id) => byId.get(id)).filter(Boolean) as Item[]) : []
    const emptyBay = assigned[i] === 'none'
    list.forEach((item) => claimed.add(item.id))
    own.push(list)
    rest.push(!named.length || (!shelf && !emptyBay))
    if (!named.length) plans.push(legacy[i] ?? 'empty')
    else if (!shelf) plans.push(emptyBay ? 'empty' : 'mixed')
    else plans.push(planForItems(list))
  }

  /* a bay with no shelf of its own takes what is left — one kind per bay, so it still reads as a shelf */
  if (named.length) {
    const pools = new Map<ShelfKind, number>()
    items.forEach((item) => {
      if (claimed.has(item.id)) return
      const plan = PLAN_FOR_KIND[item.kind]
      if (plan) pools.set(plan, (pools.get(plan) ?? 0) + 1)
    })
    const kinds = [...pools.entries()].sort((a, b) => b[1] - a[1]).map((entry) => entry[0])
    let next = 0
    for (let i = 0; i < total; i++) {
      if (plans[i] !== 'mixed') continue
      if (!kinds.length) continue
      plans[i] = kinds[next % kinds.length]
      next += 1
    }
  }

  return { cases, plans, shelves: planShelves(plans, items, claimed, own, rest), assigned }
}

/** what every bay ends up showing, so the panel can name it */
export function plansFor(config: RoomConfig, named: Shelf[], items: Item[]) {
  return layoutOf(config, items, named).plans
}

export const KIND_LABEL: Record<string, string> = {
  Book: 'books',
  Comic: 'comics',
  Manga: 'manga',
  Movie: 'films',
  'TV Series': 'series',
  Anime: 'anime',
  Game: 'games',
  'Music Album': 'records',
}

/** kinds that no visible shelf will take, so the panel can warn about them */
export function unplacedLabels(plans: ShelfKind[], items: Item[]) {
  const accepted = new Set<string>()
  plans.forEach((plan) => SHELF_PLANS[plan].kinds.forEach((kind) => accepted.add(kind)))
  const missing = new Set<string>()
  items.forEach((item) => {
    if (!accepted.has(item.kind)) missing.add(KIND_LABEL[item.kind] ?? item.kind)
  })
  return [...missing]
}

export const PLATFORMS: Record<string, { label: string; band: string; shape: 'disc' | 'cart' | 'mini' }> = {
  PS5: { label: 'PS5', band: '#2f6fb5', shape: 'disc' },
  PS4: { label: 'PS4', band: '#2f6fb5', shape: 'disc' },
  Xbox: { label: 'XBOX', band: '#4f8f45', shape: 'disc' },
  Switch: { label: 'SWITCH', band: '#cf4438', shape: 'cart' },
  PC: { label: 'PC', band: '#8d939b', shape: 'disc' },
  Retro: { label: 'RETRO', band: '#c9a227', shape: 'mini' },
}

const PLATFORM_KEYS = Object.keys(PLATFORMS)

export function platformOf(item: Item) {
  const key = item.platform && PLATFORMS[item.platform] ? item.platform : PLATFORM_KEYS[hashOf(item.id) % PLATFORM_KEYS.length]
  return { key, ...PLATFORMS[key] }
}

export const hashOf = (value: string) =>
  [...value].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 100003, 7)
