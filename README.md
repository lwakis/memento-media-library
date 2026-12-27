# Memento — Personal Media Library

[![CI](https://github.com/lwakis/memento-media-library/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/lwakis/memento-media-library/actions/workflows/ci.yml)
[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue.svg)](LICENSE)
[![Node.js >= 20.19](https://img.shields.io/badge/node-%3E%3D20.19-339933.svg)](package.json)
[![Tests: 1022 passing](https://img.shields.io/badge/tests-1022%20passing-brightgreen.svg)](#testing-and-quality)
[![Coverage: 95.66% statements](https://img.shields.io/badge/coverage-95.66%25%20statements-brightgreen.svg)](#testing-and-quality)
[![PWA ready](https://img.shields.io/badge/PWA-ready-5a0fc8.svg)](public/manifest.webmanifest)
[![React 18](https://img.shields.io/badge/React-18-61dafb.svg)](package.json)
[![TypeScript 5.6](https://img.shields.io/badge/TypeScript-5.6-3178c6.svg)](package.json)
[![Vite 7](https://img.shields.io/badge/Vite-7-646cff.svg)](package.json)
[![three.js](https://img.shields.io/badge/three.js-r169-000000.svg)](package.json)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

<p align="center">
  <img src="docs/screenshots/room.png" alt="Memento's 3D room: a walnut bookcase with books, records, a window, a floor lamp and a reading chair" width="100%" />
</p>

**Memento is a local-first personal media library for the books, manga, comics, films, series, games and music you keep.** It opens on a full 3D room with a real bookcase, remembers what you have read and watched, and includes a built-in reader and player for your own files. There is no account, no server and no cloud: your archive lives in your browser, and your media files never leave your device.

## Why Memento

- **Local-first and private.** The archive is `localStorage`, your own media files are IndexedDB, and the app shell is a service worker. Nothing is uploaded.
- **A room, not a spreadsheet.** A three.js bookcase with real shelves, covers, lighting, furniture and a photo mode — plus flat shelves, a library grid, a timeline and a year-in-review when you want to work quickly.
- **A real reader and player.** EPUB, PDF, TXT/Markdown, CBZ/ZIP comics and manga, images, audio and video open inside the app, with bookmarks, search, remembered positions, reader notes and quotes, keyboard shortcuts and a full settings panel: five backgrounds and four fonts for books, plus left-to-right or right-to-left reading for manga and per-series direction and layout. Audio can move out of the modal into the room, where the record spins on the turntable while the room stays in view.
- **Manga-first reading.** Right-to-left manga mode with a standalone cover and two-page spreads, vertical webtoon scrolling, pinch zoom, drag panning, tap zones, page thumbnails and auto-advance.
- **Works offline as a PWA.** Install it on a phone or desktop; the shell, fonts and cached covers stay available without a connection.
- **English and Russian.** The whole interface is translated, including plural forms; your own titles, notes and tags are never translated.

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.png" alt="Home page with the reading goal, personalised recommendations and real covers" width="100%" />
</p>
<p align="center">
  <img src="docs/screenshots/library.png" alt="Library grid with filters, tags, status chips and book covers" width="49%" />
  <img src="docs/screenshots/library-dark.png" alt="The same library in the dark theme" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/reader-manga.png" alt="Manga reader showing a right-to-left two-page spread" width="49%" />
  <img src="docs/screenshots/reader-epub.png" alt="EPUB reader with a sepia page and the contents panel" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/reader-manga-pages.png" alt="Manga page grid with thumbnails and a jump-to-page field" width="49%" />
  <img src="docs/screenshots/player.png" alt="Audio playing in the room: a compact vinyl player over the 3D room with the turntable visible" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/reader-manga-settings.png" alt="Manga reader settings: background, reading direction, page layout, manga mode and auto-advance" width="49%" />
  <img src="docs/screenshots/reader-book-settings.png" alt="Book reader settings: backgrounds, font, text size, line height, width and reading direction" width="49%" />
</p>
<p align="center">
  <img src="docs/screenshots/reader-manga-mobile.png" alt="Manga reader on a phone with a single page and bottom controls" width="32%" />
  <img src="docs/screenshots/settings.png" alt="Memento settings page" width="49%" />
</p>

The images are generated from the running app by `npm run screenshots` and live in [`docs/screenshots/`](docs/screenshots/).

## Features

### The room

- **A full 3D room** built with three.js, `@react-three/fiber`, `@react-three/drei` and `postprocessing`: a walnut cabinet, shelves sized to what they hold, real cover artwork, warm lighting, a window, a rug and a reading corner.
- **Six ready-made rooms** — warm walnut, white minimal, dark study, reading nook, little atelier and open studio — plus live controls for cabinet style, frame colour, shelf boards, shape, wall colour, light, book arrangement, cover displays, side art, props and furniture.
- **Drag to arrange.** Move books between bays, drag furniture and small objects across the floor, and undo the last 24 looks.
- **Photo mode** composites the current frame onto a cream print with a brass rule and hands it to the share sheet or downloads it as a PNG.
- **Soundscapes and a room tour.** Five generated soundscapes (rain, fireplace, vinyl, café, forest) and a room tour that shows once.
- **A record player in the room.** Send any audio album to the room and it plays from a compact vinyl player while the turntable turns beside the shelves; the full player is one click away.
- **A text twin and a fallback.** The room can be read as a focusable list, and when WebGL is unavailable the flat shelves remain usable.

### The library

- **163 sample objects** across books, manga, comics, films, series, anime, games and music albums, with covers, labels, series runs, reading passes and kept lines.
- **Add and edit anything.** The form fills empty fields from free, keyless catalogs (Open Library, Google Books, AniList, Wikipedia, TVmaze, CheapShark, iTunes), finds covers, scans barcodes when the browser supports `BarcodeDetector`, pastes from the clipboard and checks ISBNs.
- **Search and filters.** One search across titles, creators, series, tags, genres, ISBNs, notes and quotes, with a fuzzy fallback. Filters and sorting live in the URL, so a view can be copied, reloaded or saved.
- **Shelves and runs.** Flat shelves with drag-to-rearrange, shelf/gallery modes, series boards with reading order and gaps on the Library page for books and manga, and a **Next up** link to the first unread volume.
- **Notes, quotes and readings.** Keep a thought or a line with an optional page, chapter or timecode; save a quote or a note straight from the reader; edit it in place; track every pass through an object with its own dates, speed and minutes spent reading.
- **Goals, timeline and a year in review.** Yearly goals for books, pages, minutes and series; a timeline of starts and finishes; a year-in-review summary with finished objects, pages, five-star favourites, notes, genres and creators.
- **Discovery.** Recommendations computed from your ratings and tags, a roulette that picks from *Up next*, and a wishlist on Home.
- **Data safety.** Undo on changes, a **Recently removed** tray, an emergency snapshot, a confirmed snapshot restore, an encrypted backup (PBKDF2 + AES-GCM), JSON and CSV export/import, and Goodreads, Letterboxd and Calibre importers. JSON exports carry the archive, shelves, room, reading positions, notes, preferences, wishlist, views, room looks, goal and accessibility settings; replacing an archive replaces preferences too, and Undo restores them.
- **Continue and finish.** Cards with attached media and progress show a direct **Continue** action; the reader and player offer **Mark finished** at the end, and finishing a series volume offers the next volume.
- **Reader notes and quotes.** Select text in the EPUB or text reader to save a quote, or open the note panel to write a note tied to the chapter, page or timecode; notes land in the object's notes and journal.
- **Per-series reading settings.** Direction, spread and layout are shared by default; **Remember for this series** keeps its own settings for every volume in the series.

### Your own books, manga, films and music

Attach local files or direct links to any object under **Your copy**. Memento never downloads media on its own. Local files live in the browser's IndexedDB (`memento-media`), are never uploaded, never cached by the service worker and never included in JSON exports; exports carry only their names, roles and links. A direct link is requested only when you open the object.

- **EPUB** — chapter-by-chapter reading with a table of contents (EPUB3 nav and EPUB2 NCX), full-book search with highlighted matches, bookmarks, remembered chapter and scroll position, reading time, text size, line height, four fonts (serif, sans, literary, monospace), narrow/wide measure, justification, five backgrounds (paper, sepia, dark, night, green), left-to-right/right-to-left direction and a reset button. Internal links jump inside the book; arrow keys, PageUp/PageDown, Home/End and swipes turn chapters.
- **Text and Markdown** — TXT and Markdown with the same typography and themes. Markdown renders headings, lists, quotes, code and links safely; search highlights matches and the position is remembered.
- **Comics and manga** — CBZ/ZIP archives or a set of image files:
  - page grid with thumbnails, a jump-to-page field, a page slider and bookmark marks;
  - zoom with buttons, pinch, double-click or Ctrl/⌘+wheel; drag to pan when zoomed; rotate; fit width/page/original;
  - **reading direction** — left to right for standard comics or right to left for manga, with a **Manga mode** preset (right-to-left, spread and standalone cover in one click);
  - **page layout** — single page or two-page spread, with an optional standalone first page;
  - **vertical scroll** for webtoons, with lazy loading and visible-page tracking;
  - auto-advance slideshow, neighbour preloading, tap zones (left/right turn pages, centre hides the chrome) and an immersive mode;
  - keyboard shortcuts: arrows, PageUp/PageDown, Home/End, `+`/`−`, `0`, `R`, `Space`, `B`, `G`, `S`, `M`, `V`, `H`, `P`.
- **Audio and video** — a playlist for albums and series with previous/next, automatic advance, shuffle, repeat off/all/one, playback speed, volume/mute, ±10-second seek, track filter, remembered position with **Start over**, Media Session lock-screen controls and a download link. **Listen in the room** moves an album into a compact vinyl player over the 3D room, with the turntable visible, the full player one click away and Media Session controls on the room player too.
- **PDF and links** — the browser's own PDF viewer with download and open-in-new-tab actions; links and other files open or download.
- **Everywhere** — fullscreen, a shortcuts panel (`?`), a progress bar, a source picker when an object has several files, a **Mark finished** action at the end of a book, volume or video, and chrome that follows the chosen reader background.

CBR/RAR archives and DRM-protected EPUB/PDF files are not opened; convert them to CBZ or an unprotected file first.

### Privacy and offline

- **No backend.** `localStorage` holds the archive and settings, IndexedDB holds your media files, and Cache Storage holds the app shell, fonts and cached covers.
- **No account, no cloud, no sync.** Export a JSON file from **Settings → Between devices** and import it on another device; local media files must be attached again there.
- **PWA.** Install Memento on a phone or desktop; the service worker precaches hashed assets, stamps its cache with the build ID and shows an **Update** banner when a new version is ready.
- **Clear local data** wipes the archive, settings, trash, snapshots and media store after a confirmation.

### Interface and accessibility

- **English and Russian** with plural forms; your own words are never translated.
- **Light and dark themes**, a system-theme default, text scale from 90% to 120%, high-contrast and easy-reading switches. Settings groups its sections into **Look & language**, **The archive** and **Tools & extras**; collector fields sit under **More details** in the add/edit form.
- **Mobile navigation** with a bottom bar and a sheet for the rest; touch targets, safe-area padding and swipe gestures in the reader.
- **Keyboard first** — `⌘K` / `Ctrl K` opens the command palette, `Esc` closes dialogs, `Tab` stays inside an open card, and the reader has its own shortcuts.
- **Reduced motion** stops camera flights, breathing and keyframe animations; dialogs are modal, labelled and dismissible.

## Tech stack

- **React 18 + TypeScript 5.6**, built with **Vite 7**
- **three.js r169** with `@react-three/fiber`, `@react-three/drei` and `postprocessing` for the 3D room
- **lucide-react** for interface icons
- **Vitest 5 + Testing Library** for unit tests, **Playwright** for real-browser scenarios and visual baselines, **axe-core** for accessibility checks
- **No backend**: `localStorage` + IndexedDB + Cache Storage, deployable as a static site

## Quick start

Requirements: **Node.js 20.19+** and **npm 10**.

```bash
git clone https://github.com/lwakis/memento-media-library.git
cd memento-media-library
npm ci
npm run dev
```

Open the local URL printed by Vite (usually <http://localhost:5173>). For a production build:

```bash
npm run build
npm run preview
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check and build `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Unit tests (1022) |
| `npm run test:coverage` | Unit tests with V8 coverage gates |
| `npm run test:e2e` | Playwright scenarios (reuses a cached Chromium when available) |
| `npm run test:visual` | Playwright visual baselines |
| `npm run check` | Build + coverage gates |
| `npm run budget` | Bundle-size budgets |
| `npm run docs:check` | Documentation consistency check |
| `npm run docs:html` | Generate HTML docs into `dist/docs/` |
| `npm run screenshots` | Regenerate the README screenshots in `docs/screenshots/` |
| `npm run release` | Build a versioned zip and SHA-256 checksum |

## Testing and quality

```bash
npm test
npm run test:coverage
npm run test:e2e
npm run check
npm run budget
npm run docs:check
```

- **67 suites / 1022 tests** run in jsdom through Vitest and Testing Library.
- **Coverage** is measured with V8 and gated in `vite.config.ts` at 95% statements, 95% lines, 90% branches and 90% functions, with tighter floors for `src/lib` (100% functions), `src/components` (100% functions, 85% branches) and `src/data` (100% on every count). The current run reports **95.66% statements, 90.25% branches, 95.85% functions and 98.6% lines**.
- **40 Playwright scenarios** exercise the real browser bundle, including accessibility, corrupted storage, offline cache, scale, performance and visual baselines.
- **Bundle budgets** are enforced in CI: shell JS ≤ 170 KiB gzip, CSS ≤ 30 KiB gzip, and room chunks ≤ 320 KiB gzip each.
- **Documentation consistency** is checked by `npm run docs:check`: every public copy must match its source, quoted UI labels must exist in the dictionary, and the service worker must be stamped.

The only part not exercised in unit tests is mounting a real `<Canvas>` — the local headless environment has no GPU, so the scene graph is rendered headlessly and the WebGL fallback is tested instead. Playwright smoke tests in `e2e/` exercise the real browser bundle.

## Documentation

- **User guide** — [English](docs/user-guide.md) · [Русский](docs/user-guide.ru.md)
- **FAQ** — [English](docs/faq.md) · [Русский](docs/faq.ru.md)
- **Privacy** — [English](docs/privacy.md) · [Русский](docs/privacy.ru.md)
- **Known issues** — [KNOWN_ISSUES.md](KNOWN_ISSUES.md)
- **Changelog** — [CHANGELOG.md](CHANGELOG.md)
- **Architecture** — [docs/architecture.md](docs/architecture.md)
- **Data model** — [docs/data-model.md](docs/data-model.md)
- **API** — [docs/api.md](docs/api.md)
- **Performance** — [docs/performance.md](docs/performance.md)
- **Browser support** — [docs/browser-support.md](docs/browser-support.md)
- **Configuration** — [docs/configuration.md](docs/configuration.md) · [Environments](docs/environments.md) · [Deployment](docs/deployment.md)
- **Release process** — [docs/release-process.md](docs/release-process.md) · [Runbooks](docs/runbooks/) · [ADRs](docs/adr/) · [Decision log](docs/decision-log.md)
- **Design** — [Voice and glossary](docs/voice.md) · [Design system](docs/design-system.md) · [Brand](docs/brand.md)
- **Contributing** — [CONTRIBUTING.md](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)
- **Third-party notices** — [THIRD-PARTY.md](THIRD-PARTY.md) · [public/licenses.txt](public/licenses.txt)

## Project structure

- `src/App.tsx` — screens, navigation and state; the add/edit form lives in `ItemSheet.tsx` and settings in `SettingsPage.tsx`
- `src/Room3D.tsx` and `src/room/` — the 3D room: textures, decor, ambient life, books, furniture, the case and the pure room vocabulary
- `src/components/MediaViewer.tsx` and `RoomPlayer.tsx` — the built-in reader and player: EPUB, text/Markdown, comics and manga, images, audio/video, PDF and links, plus the compact vinyl player that lives over the room
- `src/lib/` — reader settings and helpers, EPUB/CBZ/ZIP parsing, media storage, search, importers, dates, goals, backup, encryption, i18n and the small shared utilities
- `src/data/` — the sample archive, shelves, extras and reading passes
- `src/hooks/` — archive persistence, library filters, card windowing and hotkeys
- `src/components/` — shelves, item cards, notes, timeline, settings, room panels, onboarding, command palette and the phone bar
- `src/__tests__/` — 66 Vitest suites
- `e2e/` — Playwright scenarios and visual baselines
- `docs/` — user guide, architecture, data model, performance, ADRs, runbooks and screenshots
- `scripts/` — bundle budget, docs check, docs HTML, release and screenshot generation

## Browser support and performance

Memento targets the last two versions of Chrome, Firefox, Safari and Edge, with minimums of Chrome 111, Safari 16.4, Firefox 115 and Edge 111. PWA installation and offline caching require HTTPS or `localhost`. See [docs/browser-support.md](docs/browser-support.md) for details and graceful-degradation notes.

The first screen is quick to arrive: three.js and the room live in a separate chunk fetched only when the room opens. The entry bundle is **342.70 kB (108.85 kB gzip)**; the room chunks total **937.77 kB (245.63 kB gzip)** — `Room3D` 109.19 kB (30.05 kB gzip), `three` 743.41 kB (195.72 kB gzip) and `postprocessing` 85.17 kB (19.86 kB gzip). The stylesheet is **153.04 kB (30.22 kB gzip)**, and the lazy `MediaViewer` chunk is **52.54 kB (15.11 kB gzip)**. Budgets and measurements are recorded in [docs/performance.md](docs/performance.md).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md) first, then use the issue and pull-request templates in `.github/`. Run `npm run check` before opening a PR; `npm run test:e2e` and `npm run docs:check` are good ideas too.

## License

Copyright (c) 2026 lwakis.

Memento's own code is licensed under the **PolyForm Noncommercial License 1.0.0** — free for personal, educational, research and other non-commercial use; commercial use is not permitted without a separate license. See [LICENSE](LICENSE). Bundled libraries and self-hosted fonts remain under their own licenses, listed in [THIRD-PARTY.md](THIRD-PARTY.md) and [public/licenses.txt](public/licenses.txt).

## Acknowledgements

Built with [React](https://react.dev/), [three.js](https://threejs.org/), [Vite](https://vite.dev/), [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/) and [lucide](https://lucide.dev/). The sample archive uses public cover and metadata catalogs; see [docs/privacy.md](docs/privacy.md) for the full list.
