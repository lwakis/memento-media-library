/**
 * Every localStorage key the app owns, in one place.
 *
 * Modules still export their own KEY constant, but the value comes from here.
 * "Clear local data" walks DATA_KEYS instead of a hand-kept list that could
 * quietly fall behind whenever a feature adds a new key.
 */
export const KEYS = {
  items: 'memento-items',
  shelves: 'memento-shelves',
  room: 'memento-room',
  theme: 'memento-theme',
  tour: 'memento-tour',
  onboarding: 'memento-onboarding',
  collapsed: 'memento-collapsed',
  sort: 'memento-sort',
  goal: 'memento-goal',
  lastExport: 'memento-last-export',
  backupSnooze: 'memento-backup-snooze',
  ambience: 'memento-ambience',
  ambienceVolume: 'memento-ambience-volume',
  language: 'memento-language',
  fontScale: 'memento-font-scale',
  trash: 'memento-trash',
  views: 'memento-views',
  schema: 'memento-schema',
  wishlist: 'memento-wishlist',
  profiles: 'memento-profiles',
  focusLog: 'memento-focus-log',
  challenges: 'memento-challenges',
  roomPresets: 'memento-room-presets',
  a11y: 'memento-a11y',
  searchHistory: 'memento-search-history',
  reader: 'memento-reader',
  reading: 'memento-reading',
  snapshot: 'memento-snapshot',
} as const

/** what "Clear local data" wipes: the archive, its settings and every derived list */
export const DATA_KEYS: string[] = [
  KEYS.items,
  KEYS.shelves,
  KEYS.room,
  KEYS.theme,
  KEYS.tour,
  KEYS.collapsed,
  KEYS.sort,
  KEYS.goal,
  KEYS.lastExport,
  KEYS.backupSnooze,
  KEYS.ambience,
  KEYS.ambienceVolume,
  KEYS.language,
  KEYS.fontScale,
  KEYS.trash,
  KEYS.views,
  KEYS.schema,
  KEYS.wishlist,
  KEYS.profiles,
  KEYS.focusLog,
  KEYS.challenges,
  KEYS.roomPresets,
  KEYS.a11y,
  KEYS.searchHistory,
  KEYS.reader,
  KEYS.reading,
]
