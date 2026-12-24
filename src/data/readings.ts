import type { Reading } from '../types'

/**
 * The sample archive remembers when things were actually read, watched and played —
 * including a couple of second passes, so the timeline has something to show.
 * Dates are ISO days; a pass with no finish is one that is still open.
 */
const pass = (id: string, started: string, finished?: string): Reading => ({ id, started, finished })

export const readings: Record<string, Reading[]> = {
  /* two passes through the same book — the first one finished, the second still open */
  dune: [pass('r-dune-1', '2026-09-28', '2026-10-19'), pass('r-dune-2', '2026-10-24')],
  hobbit: [pass('r-hobbit-1', '2026-01-04', '2026-01-18'), pass('r-hobbit-2', '2026-10-20', '2026-11-02')],
  maus: [pass('r-maus-1', '2025-11-02', '2025-11-20'), pass('r-maus-2', '2026-08-10', '2026-08-24')],
  'berserk-vol-2': [pass('r-berserk-2-1', '2025-12-01', '2025-12-16'), pass('r-berserk-2-2', '2026-09-05', '2026-09-22')],

  /* finished, with the dates that make a reading speed possible */
  'the-shadow-of-the-wind': [pass('r-shadow-1', '2025-01-06', '2025-02-02')],
  'house-of-leaves': [pass('r-house-1', '2025-03-02', '2025-04-11')],
  'a-canticle-for-leibowitz': [pass('r-canticle-1', '2025-05-19', '2025-06-08')],
  'roadside-picnic': [pass('r-roadside-1', '2025-07-01', '2025-07-14')],
  'snow-crash': [pass('r-snow-1', '2025-08-11', '2025-09-09')],
  'the-long-way-to-a-small-angry': [pass('r-longway-1', '2026-01-20', '2026-02-28')],
  '1984': [pass('r-1984-1', '2026-02-01', '2026-02-17')],
  'fahrenheit-451': [pass('r-f451-1', '2026-02-20', '2026-03-06')],
  'the-master-and-margarita': [pass('r-master-1', '2026-03-03', '2026-03-29')],
  'the-remains-of-the-day': [pass('r-remains-1', '2026-04-05', '2026-04-24')],
  ubik: [pass('r-ubik-1', '2026-04-10', '2026-04-30')],
  neuromancer: [pass('r-neuro-1', '2026-05-02', '2026-05-20')],
  'the-sea-the-sea': [pass('r-sea-1', '2026-05-11', '2026-06-04')],
  hyperion: [pass('r-hyperion-1', '2026-06-01', '2026-06-15')],
  'the-book-of-disquiet': [pass('r-disquiet-1', '2026-06-20', '2026-07-30')],
  'klara-and-the-sun': [pass('r-klara-1', '2026-07-02', '2026-08-01')],
  'the-three-body-problem': [pass('r-threebody-1', '2026-08-04', '2026-08-25')],
  'station-eleven': [pass('r-station-1', '2026-09-01', '2026-09-27')],
  'the-city-the-city': [pass('r-city-1', '2026-10-03', '2026-10-14')],
  'the-unbearable-lightness-of-be': [pass('r-lightness-1', '2026-11-02', '2026-11-16')],

  /* manga and comics keep their dates too */
  'pluto-vol-1': [pass('r-pluto-1', '2026-07-10', '2026-07-18')],
  solanin: [pass('r-solanin-1', '2026-06-05', '2026-06-12')],
  'tokyo-ghoul-vol-1': [pass('r-ghoul-1', '2026-05-25', '2026-06-10')],
  'the-sandman-preludes-nocturnes': [pass('r-sandman-1', '2026-10-05', '2026-11-01')],
  'transmetropolitan-vol-1': [pass('r-transmet-1', '2026-02-10', '2026-03-12')],

  /* still open — a start with no finish is what "reading now" looks like on the timeline */
  'the-left-hand-of-darkness': [pass('r-lefthand-1', '2026-11-10')],
  'the-name-of-the-rose': [pass('r-rose-1', '2026-11-01')],
  'the-overstory': [pass('r-overstory-1', '2026-11-18')],
  'never-let-me-go': [pass('r-never-1', '2026-11-05')],
  'the-count-of-monte-cristo': [pass('r-monte-1', '2026-10-28')],
  'akira-vol-1': [pass('r-akira-1', '2026-11-12')],
  'monster-vol-1': [pass('r-monster-1', '2026-09-30')],
  watchmen: [pass('r-watchmen-1', '2026-10-10')],
  'vinland-saga-vol-3': [pass('r-vinland3-1', '2026-11-20')],
  '20th-century-boys-vol-1': [pass('r-20cb-1', '2026-08-30')],
  'blame-vol-1': [pass('r-blame-1', '2026-07-20')],
  'yotsuba-vol-1': [pass('r-yotsuba-1', '2026-06-15')],
  'one-piece-vol-1': [pass('r-onepiece-1', '2026-05-01')],
  'hellboy-seed-of-destruction': [pass('r-hellboy-1', '2026-04-01')],
  'saga-vol-1': [pass('r-saga-1', '2026-03-01')],
  'nausicaä-of-the-valley-of-the': [pass('r-nausicaa-1', '2026-02-01')],
  'uzumaki-vol-1': [pass('r-uzumaki-1', '2026-01-15')],
  'chainsaw-man-vol-2': [pass('r-chainsaw2-1', '2026-12-01')],
  'dorohedoro-vol-1': [pass('r-dorohedoro-1', '2026-11-25')],

  /* films, series, games and records: the same idea, without a page count */
  interstellar: [pass('r-interstellar-1', '2026-11-29', '2026-11-29')],
  blade: [pass('r-blade-1', '2026-11-22', '2026-11-22')],
  dune2: [pass('r-dune2-1', '2026-11-08', '2026-11-08')],
  'under-the-skin': [pass('r-skin-1', '2026-10-22', '2026-10-22')],
  moon: [pass('r-moon-1', '2026-05-13', '2026-05-13')],
  breaking: [pass('r-breaking-1', '2026-11-01')],
  severance: [pass('r-severance-1', '2026-11-02')],
  rdr2: [pass('r-rdr2-1', '2026-10-15')],
  cyberpunk: [pass('r-cyberpunk-1', '2026-09-10', '2026-11-18')],
  witcher: [pass('r-witcher-1', '2026-06-01', '2026-08-20')],
  ram: [pass('r-ram-1', '2026-11-27')],
  inrainbows: [pass('r-inrainbows-1', '2026-11-17')],
  'kid-a': [pass('r-kida-1', '2026-09-05')],
  endtroducing: [pass('r-endtroducing-1', '2026-04-12')],
  untrue: [pass('r-untrue-1', '2026-04-12')],
}
