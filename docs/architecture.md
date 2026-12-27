# Architecture

Memento is a static single-page application. There is no server process: the browser is the database, the file system is the export format, and free public catalogs supply metadata and cover artwork.

## Context

```
Visitor ── browser ── Memento SPA ──┬── localStorage (28 memento-* keys, listed in `src/lib/keys.ts`)
                                     ├── IndexedDB `memento-media` (the visitor's own files)
                                     ├── Open Library / Google Books / AniList / TVmaze / Wikipedia / CheapShark / iTunes (JSON)
                                     └── Open Library / Google Books / AniList / TVmaze / Wikipedia / CheapShark / iTunes / TMDB / Unsplash / Cover Art Archive (images)
```

Data never leaves the browser unless the visitor explicitly exports a file or the app requests a cover/work lookup. See [api.md](api.md) for the list of endpoints and [data-model.md](data-model.md) for the keys.

## Layers and dependency rules

| Layer | Files | May import | Must not import |
| --- | --- | --- | --- |
| Shell / state | `src/App.tsx`, `src/main.tsx` | everything | — |
| Screens | `src/components/*.tsx`, `src/Room3D.tsx`, `src/room/*` | `lib/`, `types`, `data/`, other components | direct `localStorage`, direct `fetch` |
| Pure logic | `src/lib/*.ts` | `types`, `config`, other `lib` | React components |
| Vocabulary | `src/room/config.ts`, `src/types.ts`, `src/config.ts` | nothing app-specific | anything from `components/` |
| Sample data | `src/data/*.ts` | `types` | `lib`, `components` |
| Tests | `src/__tests__`, `src/test`, `e2e/` | everything | — |

Two hard rules follow from this:

1. **All archive storage goes through `src/lib/storage.ts`.** It provides an in-memory fallback and reports refused writes. A component that calls `localStorage` directly breaks both. Large media blobs go through `src/lib/mediaStore.ts` (IndexedDB with an in-memory fallback) instead of `localStorage`.
2. **All network JSON goes through `src/lib/http.ts`.** It supplies the timeout and a polite `null` on failure. Addresses live in `src/config.ts`, so a mirror can be configured with `VITE_*`. User-supplied media URLs are opened only by the reader/player, never fetched automatically.

## Data flow

```
keyboard / pointer
      │
      ▼
App event handler ── pure lib function (dates, tags, goal, search…)
      │                         │
      │                         ▼
      │                   derived useMemo lists
      ▼
setItems / setShelves / setRoomConfig
      │
      ├──▶ useEffect ── storage.writeJson('memento-items', items)
      ├──▶ autoBackup ── storage.writeJson('memento-snapshot', …) once a day
      └──▶ memoised Room3D (only when a prop really changed)
```

The hash address is a *view* of the state: `parseHash()` feeds the filter state on load, and `navigate()` writes kind, status, tag, year, genre, shelf, 5★, sort and query back into the URL. See `src/lib/route.ts`.

## Rendering boundaries

- `AppBoundary` wraps the whole app and explains where data still lives after a crash.
- `RoomBoundary` wraps `Room3D`; a failed lazy chunk leaves the flat archive usable and offers a retry.
- `Room3D` is `memo`ised and receives rounded time (five minutes) so clock ticks do not rebuild the scene. Its textures, small decor and ambient pieces live in `src/room/` so the scene file stays readable.
- The add/edit/shelf/fill forms are one `SheetModal` component; `App` owns the draft state and passes it down, so typing never reaches the memoised room.
- `MediaViewer` is a lazy chunk: the shell only loads the reader/player when the visitor opens an object with an attached source. It holds the EPUB/text reader (contents, search, bookmarks, typography, remembered position, quote selection and note panel), the comic/manga/image viewer (page grid with jump and bookmark marks, zoom/pan/pinch, rotation, fit modes, spread with a standalone cover, manga mode, vertical scroll, auto-advance, tap zones, immersive chrome, page journal notes), the audio/video playlist (shuffle, repeat, speed, resume, Media Session, finish on the last video) and the PDF/link fallbacks. EPUB and CBZ parsing use a small built-in ZIP reader (`src/lib/zip.ts`) and the browser's `DecompressionStream`, so no archive library ships in the shell. Reader settings (including per-series/per-item overrides) live in `memento-reader`; positions and bookmarks live in `memento-reading`; reading minutes are added to the current pass in `Item.reads`. The room player (`RoomPlayer`) publishes Media Session metadata and play/pause/previous/next/seek handlers. `applyProgress` in `src/lib/progress.ts` keeps progress, page counts, status and reading passes in step across the reader, player and cards.
- Motion uses CSS keyframes and `usePresence`; there is no animation library.

## Environments and delivery

`npm run dev` (Vite dev server), `npm run preview` (production bundle locally), CI and the deployed static host are described in [environments.md](environments.md) and [deployment.md](deployment.md). The release and rollback steps live in [release-process.md](release-process.md).

## Where to start when changing something

See [CONTRIBUTING.md](../CONTRIBUTING.md) for the concrete checklists: adding an `Item` field, adding a screen and adding a setting.

## Decisions

The reasoning behind major choices is recorded in [adr/](adr/) and summarised in [decision-log.md](decision-log.md).

## Performance and browser support

See [docs/performance.md](performance.md) for the CI-enforced budgets, measured values and cache strategy, [docs/browser-support.md](browser-support.md) for the supported browser matrix and graceful degradation, and [ADR-0008](adr/0008-room-chunk-budget.md) for the vendor-splitting decision.
