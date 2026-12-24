/** Shared kind groups for the library filters and the section pills. */
export const BOOK_KINDS = ['Book', 'Manga', 'Comic']
export const FILM_KINDS = ['Movie', 'TV Series', 'Anime']

export const SECTIONS: { value: string; label: string }[] = [
  { value: 'All', label: 'All items' },
  { value: 'Books', label: 'Books & Manga' },
  { value: 'Films', label: 'Films & TV' },
  { value: 'Games', label: 'Games' },
  { value: 'Music', label: 'Music' },
]

export const SUBKINDS: Record<string, { value: string; label: string }[]> = {
  Books: [
    { value: 'Books', label: 'All books & manga' },
    { value: 'Book', label: 'Book' },
    { value: 'Manga', label: 'Manga' },
    { value: 'Comic', label: 'Comic' },
  ],
  Films: [
    { value: 'Films', label: 'All films & TV' },
    { value: 'Movie', label: 'Movie' },
    { value: 'TV Series', label: 'TV' },
    { value: 'Anime', label: 'Anime' },
  ],
}

export function sectionOfKind(kind: string): string {
  if (kind === 'Books' || kind === 'Films') return kind
  if (kind === 'Games' || kind === 'Game') return 'Games'
  if (kind === 'Music' || kind === 'Music Album') return 'Music'
  return BOOK_KINDS.includes(kind) ? 'Books' : FILM_KINDS.includes(kind) ? 'Films' : 'All'
}
