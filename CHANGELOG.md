# Changelog

All notable changes to Memento are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow Semantic Versioning.

## [Unreleased]
### Changed — review pass: fewer extras, stronger core

- **Continue and finish.** Cards with attached media and progress show a direct **Continue** action; the reader and player offer **Mark finished** at the end of a book, volume or video, and finishing a series volume offers the next volume. `applyProgress` in `src/lib/progress.ts` keeps progress, page counts, status and reading passes in step across cards, reader and room player.
- **Reader notes and quotes.** Select text in the EPUB or text reader to save a quote, or open the note panel to write a note tied to the chapter, page or timecode; notes land in the object's notes and journal. Comics and images add page journal entries.
- **Per-series reading settings.** Direction, spread and layout are shared by default; **Remember for this series** keeps its own settings for every volume in the series, and **Use the default settings** clears the override.
- **Reading sessions replace the Pomodoro timer.** Time spent in the reader is added to the current reading pass as minutes and to the reading-session log; the room keeps its soundscapes and tour but no longer has a 25/5 timer, focus controls or focus config.
- **Complete export and import.** JSON exports carry the archive, shelves, room, reading positions, notes, preferences, wishlist, saved views, room looks, goal and accessibility settings. Replacing an archive replaces preferences too; merging keeps both libraries and merges reading positions; Undo restores the previous preferences.
- **Room player Media Session.** The compact vinyl player publishes metadata and play/pause/previous/next/seek handlers, matching the full player.
- **Removed extras:** profiles/multiple libraries, reading challenges, the separate Statistics page (the year-in-review summary now lives on Timeline), the Pomodoro focus timer and its room controls, and the Home kind walls. Series boards moved to Library for books and manga; the wishlist moved to Home; Smart lists keeps generated collections.
- **Simpler forms and settings:** collector fields sit under **More details** in the add/edit form; Settings is grouped into **Look & language**, **The archive** and **Tools & extras**; the room panel no longer carries focus controls.
- New `src/lib/progress.ts` and `src/lib/preferences.ts`; `MediaViewer` reports reading minutes and supports per-series overrides; `RoomPlayer` publishes Media Session metadata and handlers. Tests cover progress, journal entries, reading minutes, per-series overrides, preferences, Media Session and the reader flow.

### Added — listening in the room

- **Listen in the room** moves an audio album out of the full-screen player into a compact vinyl player over the 3D room. The turntable appears beside the shelves, the record spins while the track plays, and the full player is one click away. The object card also offers the action directly for audio objects.
- New `src/components/RoomPlayer.tsx` with play/pause, previous/next, seek, shuffle, repeat, volume/mute, remembered position and progress reporting; `Room3D` accepts a `turntable` prop so the record player can stand in the room without changing the ambience.
- README screenshots now use real covers, public-domain Hokusai Manga pages and a room-visible vinyl player; the Home page screenshot shows real recommendation covers (Arrival, Blade Runner, Children of Time, Solaris), and the screenshot script waits for visible covers, retries navigation and blocks the service worker so external art cannot hold up the capture.

### Added — your own copy: reader and player

- Every object can now carry the visitor's own source: local files (EPUB, PDF, TXT/Markdown, CBZ/ZIP images, images, audio, video) or a direct URL, attached in the add/edit form under **Your copy**. Memento never downloads media on its own.
- A lazy full-screen reader/player opens from the object card: EPUB chapter reader with text size and paper/sepia/dark/night/green backgrounds, browser PDF viewer, CBZ/image comic reader with buttons, arrow keys, swipe and fit modes, text reader, audio/video playlists with previous/next and auto-advance, and link/download fallback.
- Local files live in IndexedDB `memento-media` (with an in-memory fallback), never in `localStorage`, never uploaded and never included in JSON exports; **Clear local data** removes them. Reader settings persist in `memento-reader`; reading positions and bookmarks persist in `memento-reading`.
- Reader polish: EPUB table of contents (EPUB3 nav and EPUB2 NCX), internal chapter links, full-book search with highlighted matches, bookmarks, remembered chapter/scroll position, reading time, line height, four fonts (serif, sans, literary, monospace), narrow/wide measure, justification, five backgrounds (paper, sepia, dark, night, green), reading direction and a reset button; Markdown renders headings, lists, quotes, code and links safely.
- Comic polish: page grid with thumbnails, jump-to-page and bookmark marks, page slider, zoom, rotation, fit width/page/original, two-page spread, right-to-left manga mode, auto-advance slideshow, neighbour preloading and keyboard shortcuts.
- Manga reader polish: **Manga mode** preset (right-to-left, spread, standalone cover), explicit left-to-right/right-to-left reading direction, single-page/two-page layout, vertical scroll for webtoons, pinch/double-click/wheel zoom with drag panning, tap zones and immersive chrome, standalone first page, bookmark marks in the page grid, a reset button and extra shortcuts (`B`, `G`, `S`, `M`, `V`, `H`, `P`).
- Player polish: shuffle, repeat off/all/one, playback speed, volume/mute, ±10-second seek, track filter, remembered playback position with **Start over**, Media Session lock-screen controls and a download link.
- Viewer chrome: fullscreen, shortcuts panel (`?`), progress bar, source picker, download action and chrome that follows the chosen reader background.
- New `src/lib/media.ts`, `mediaStore.ts`, `zip.ts`, `epub.ts`, `comic.ts`, `reader.ts`, `MediaSourceField.tsx` and `MediaViewer.tsx`; the built-in ZIP reader uses the browser's `DecompressionStream` instead of a bundled archive library.
- New tests cover roles, storage, ZIP/EPUB/CBZ parsing, reader settings, the source field, every viewer mode and the app integration.

### Added — free metadata providers for every kind

- Films, TV series, anime, games and music albums now autofill from free, keyless public catalogs: Wikipedia for films, Wikipedia + TVmaze for series, AniList for anime and manga, Wikipedia + CheapShark for games, and iTunes + Wikipedia for albums.
- Books and comics keep Open Library and gain a Google Books metadata fallback when Open Library returns nothing; manga asks AniList first and tops up with Open Library and Google Books.
- Cover lookup now works for every kind, names the catalogs under the picker, and caches answers per kind; the About page and privacy docs list every provider.
- New `src/lib/providers.ts` holds the URL builders, parsers and merge rules; `providers.test.ts` covers them. 1022 unit tests across 67 suites; shell 103.9 KiB gzip, CSS 28.5 KiB gzip.

### Changed — optimization pass

- `RoomPanel`, `SettingsPage` and `ItemSheet` load as separate chunks, so the shell no longer carries the room controls, settings or add/edit form on first paint; their CSS travels with them.
- Post-processing lives in its own lazy `RoomEffects` chunk; the lite room path never requests it.
- `useCardWindow` coalesces scroll and resize work into one animation frame and caches grid metrics until the layout changes.
- Search builds a lower-case index once per archive change; typing reuses it instead of re-normalising every object.
- Software WebGL rooms drop to DPR 1, disable shadows and antialiasing, bake contact shadows once and show a shelf poster until the first frame.
- Bundle after the pass: shell 94.9 KiB gzip, Room3D 29.3 KiB, post-processing 19.4 KiB, CSS 25.1 KiB.

### Fixed — technical review

- External lookups no longer send `X-Request-Id` cross-origin, so Open Library and cover requests pass CORS preflight; the request id stays local for diagnostics.
- Room and ambience enums reject inherited keys and invalid values; stored items, shelves, profiles, trash, room presets, snapshots, views, wishes and challenges are validated at every read boundary.
- CSV exports neutralize spreadsheet formulas; repeated imports no longer duplicate notes; HTML entities decode in one pass; CSV imports are capped at 5 MB.
- Clear-local removes the onboarding marker and no longer recreates an empty emergency snapshot; legacy bare-array imports replace stale shelves; emergency export uses the storage memory fallback.
- Downloads keep their object URL alive briefly before revoking; PBKDF2 uses 600,000 iterations; the onboarding step resets on reopen; note rows no longer nest buttons; debounced writers dispose on unmount.
- Software WebGL renderers use the lite room path; search results are deferred; weak-device detection tolerates throwing navigator getters; the Netlify camera policy allows the barcode scanner.

### Changed — repository polish

- License changed from MIT to **PolyForm Noncommercial License 1.0.0** (copyright `lwakis`); bundled libraries and self-hosted fonts keep their own licenses.
- Added CI and release workflows, Dependabot, issue and pull-request templates, Code of Conduct, Security policy, CODEOWNERS, `.editorconfig`, `.nvmrc` and `AUTHORS.md`.
- Service worker waits for **Reload** before activating, stamps opaque cover TTL in a meta cache, skips query navigations in the shell cache, tolerates partial precache and supports `VITE_BASE` subpaths; the manifest uses relative URLs.
- Public HTML documentation rewrites cross-page links and fails on broken links; README gained badges, a tech-stack section, a scripts table and contributing/security links.

### Changed — refactor pass

- The room is split into focused modules: `src/room/textures.ts` (canvas textures), `src/room/decor.tsx` (small objects), `src/room/ambient.tsx`, `src/room/books.tsx`, `src/room/furniture.tsx` and `src/room/case.tsx`; `Room3D.tsx` drops from 4,879 to 433 lines.
- The add/edit form moved out of `App` into `ItemSheet.tsx` — the draft, the validation, the duplicate offer and the barcode scan live there, and `App` only saves.
- All storage keys live in `src/lib/keys.ts`; “Clear local data” walks `DATA_KEYS` instead of a hand-kept list. Every read and write goes through `readRaw`/`writeRaw`, so a refused store is visible instead of silent, and `keysWithPrefix` lists what a cache owns.
- The Russian dictionary is its own lazy chunk (25.8 KiB gzip): an English visitor never downloads it, and the switch waits for it before the first Russian frame.
- Lists share one `Intl.Collator` (`src/lib/text.ts`), replacing `String#localeCompare` in every sort comparator.
- The archive is written part by part: only `items`, `shelves` or the room that actually changed is serialised again.
- Fonts are self-hosted (`public/fonts`, five `woff2` files) with `preload` and `unicode-range`; there is no request to Google Fonts any more.
- `netlify.toml` marks hashed assets and fonts immutable, keeps `index.html` out of the cache, and sends `nosniff`, a referrer policy, a permissions policy and a content security policy.
- Toolchain on Vite 7 and Vitest 5; `npm audit` reports no vulnerabilities.
- 813 unit tests across 53 suites; bundle stays within budget (shell 104.2 KiB gzip, room 29.4 KiB gzip, CSS 27.6 KiB gzip).

### Changed — scale and access pass

- `App.tsx` is down to about a thousand lines: the archive writer, the library filters and the keyboard shortcuts are hooks, the sorting helpers live in `lib/sorting.ts`, and the settings page is a component instead of a 7,517-character JSX line.
- The room has a text twin: the “Room as a list” button writes out every shelf and every unplaced object as a focusable button, arrow keys walk it, Enter opens the card, and a live region announces the shelf in focus. `prefers-reduced-motion` stops the camera flight, the breathing and the depth of field.
- The library grid is windowed: `useCardWindow` mounts only the rows near the viewport and holds the scrollbar with spacers, so five thousand objects still paint about two screens of cards. `e2e/scale.spec.ts` seeds 5,000 items, checks the first card from inside the page and keeps the scenario in CI.
- Archive writes are debounced for 250 ms and flushed on `pagehide`, `beforeunload` and a hidden tab; tests keep the old synchronous behaviour so an assertion right after an action still sees the stored value.
- Diagnostics report `navigator.storage.estimate()` — used and quota in readable units, or “unavailable” when the browser withholds it.
- `axe` runs against home, library, settings and the room in Playwright; accessible names now include the visible glyphs on the quick-action buttons, and the sidebar labels are not duplicated when expanded.

### Fixed — refactor pass

- Arrow keys move through the library grid again: focus sits on the button inside a card, so the handler never recognised the card it was on, and it then focused the plain `div` instead of the button.
- Clicking a card while picking objects toggles it once: the button inside the card was bubbling its click to the card around it, so every pick undid itself.
- Cover lookup drops two unreachable `catch` branches: `fetchJson` already reports a refused or hanging request as `null`.
- Saving a library, a room look, a view or a wishlist entry no longer says “Saved” when the browser refused the write: the toast turns into “Not saved — this browser is out of room” and the storage banner appears.
- The visual baselines freeze the clock, so the date on Home and the yearly counters stop turning a screenshot into a daily diff.

### Fixed — twenty-feature re-check

- Command palette works from the keyboard: focus lands in the search field, arrows/Home/End/Enter drive the list, and the active row scrolls into view.
- Palette commands always act on the current archive (an edited title is no longer exported stale).
- Year in review counts every finished pass, so a book reread this year still appears in the earlier year; reading velocity ignores books that were only started.
- Fuzzy search accepts a swapped pair (“dnue” → “Dune”) without matching a different short word (“Blue”).
- Offline navigation keeps the query string, so a share target still opens its draft without a network.
- A new arrival is stamped with the local day, not the UTC one, so adding a book just after midnight puts it at the top instead of yesterday's list.
- 11 new Playwright scenarios cover share target, Web Crypto, file handling, the clipboard, Calibre CSV and challenges in a real browser.

### Added — twenty-feature pass

- Share target and file handling in the manifest: shared links pre-fill the add form, archives open from the OS.
- Clipboard paste in the add form (ISBN, link or “Title — Creator”), command palette (⌘P / Ctrl P), fuzzy search fallback, and recent searches.
- Year in review with reading velocity and a shareable summary; roulette “Pick for me”; local recommendations from your own ratings.
- Rich notes: bold, italic, code and [[links]] between objects; wishlist with prices and a gift picker; reading challenges as JSON files.
- Several libraries per browser (save/open/remove with Undo), saved room looks, and a focus log counted in goals.
- Calibre CSV import; accessibility switches (high contrast, easy-reading type); encrypted backup (PBKDF2 + AES-GCM) with diff preview.
- 747 unit tests across 46 suites and 34 Playwright scenarios; new components keep 100% function coverage.

### Changed — performance and compatibility audit (265–299)

- three.js, postprocessing and React moved into their own chunks; the flat library no longer downloads the 3D bundle at all (the preload helper is pinned to the react chunk).
- Open Library and Google Books are queried in parallel; a 429 with `Retry-After` is retried once (capped at 2 s); every call gets a local request id for diagnostics.
- Settings → Diagnostics shows version, build date, user agent, request latency p50/p95 and the 429 count, and copies the block to the clipboard.
- Service worker: navigation is network-first, covers are cached for 7 days with a 200-entry cap.
- Shelf covers use thumbnail URLs; Save-Data and 2G always get thumbnails; weak devices drop post-processing and soft shadows in the room.
- Timeline, Notes and Smart lists load as separate chunks.
- PNG icons (192, 512, maskable, apple-touch), install prompt, iOS meta tags and an offline indicator.
- Dates use the local calendar instead of UTC, and Russian labels follow the interface language.
- Bundle budget script, Core Web Vitals guard, browserslist, optional WebKit/Firefox Playwright projects; docs for performance, browser support and ADR-0008/0009/0010.
- Touch reorder on shelves (long-press, then arrows) and 44 px touch targets.
### Changed — lifecycle audit pass (566–604)

- Import into a non-empty library now asks **Replace library** or **Merge instead**; a newer archive version is rejected instead of silently misread.
- **Clear local data** now removes lookup caches, all three emergency snapshots and service-worker caches as promised.
- Emergency snapshots keep three dated restore points instead of one.
- Recently removed entries expire after 30 days; emptying the tray asks for confirmation and offers Undo.
- First-run guide and room tour can be replayed from Settings without clearing the archive.
- Reading histories (`reads`, `statusLog`, `customFields`) survive a library merge.
- Unused-import checks are enabled in TypeScript and 77 dead declarations were removed.
- Added lifecycle calendar, owner registry, retention policy, deployment inventory and two runbooks.


## [1.1.0] - 2026-12-17

### Added

- Hash routes for every screen, with filters, sort and query in the address; reload, Back and pasted links work.
- One search over objects, notes and quotes, with its own results page.
- Undo in the toast, a Recently removed tray, and confirmations before irreversible actions.
- Reading goals for books, pages, minutes and series; manga and comics count toward the yearly target.
- ISBN, publisher, language, format, location, loaned to and price on each object; batch ISBN paste with checksum validation.
- Saved views, multi-genres, custom fields, form validation and a page-linked reading journal.
- Goodreads and Letterboxd CSV export, JSON archive export, emergency snapshot and a restore button.
- English/Russian interface dictionary with plural forms, system theme default and 90–120% text scale. Visitor-written content stays untouched.
- Bottom navigation on phones, a filters drawer, skip link, arrow-key grid navigation and a shortcut sheet.
- PWA manifest, icon and a build-stamped service worker that caches the shell, covers and fonts.
- A real About page with links to the user guide and known issues.

### Changed

- `framer-motion` removed; motion is CSS keyframes plus `usePresence`.
- `Room3D` memoised; the focus timer ticks on its own so the app no longer re-renders four times a second.
- The room's rituals moved behind an explicit Atmosphere mode; the room stays the first screen.
- Toast Undo window extended from 6 to 12 seconds.
- Backup banner made compact and dismissible for the session.
- Central configuration in `src/config.ts`; every API address and limit can be overridden with `VITE_*`.

### Fixed

- Mobile "Favorites" no longer links to the room; the 5★ filter does the job.
- Bulk status edits now write a status-log entry and are undoable; bulk removal asks first.
- "Clear local data" also clears language, text scale, saved views, trash, snapshot and onboarding flag.
- Duplicate progress blocks removed from Home; About no longer shows a placeholder message.
- Scan barcode is hidden when `BarcodeDetector` is unavailable.
- Service worker now registers on localhost as a safe context and announces updates.

### Security

- `npm audit --omit=dev` reports zero vulnerabilities. Dev advisories are tracked in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## [1.0.0] - 2026-12-01

- Initial prototype: local media archive, 3D room, flat shelves, notes, tags, series, CSV import and localStorage persistence.
