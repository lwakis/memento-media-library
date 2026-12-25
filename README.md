# Memento — Personal Media Library

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue.svg)](LICENSE)
[![Node.js >= 20.19](https://img.shields.io/badge/node-%3E%3D20.19-339933.svg)](package.json)
[![Tests: 995 passing](https://img.shields.io/badge/tests-995%20passing-brightgreen.svg)](#test)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

A React + TypeScript web app for a personal media archive, built around a full 3D room with a real bookcase. The library holds more than a hundred and sixty real books, films, games and records, each with its own cover artwork, its own labels, and — for the ones that earned it — the lines you kept from them.

## Tech stack

- **React 18 + TypeScript**, built with **Vite 7**
- **three.js** with `@react-three/fiber`, `@react-three/drei` and `postprocessing` for the 3D room
- **Vitest 5 + Testing Library** for unit tests, **Playwright** for real-browser scenarios
- **No backend**: `localStorage` + IndexedDB + Cache Storage, deployable as a static site

## Run locally

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173). Node 20.19+ and npm 10 are required; use `npm ci` for a reproducible install.

## Documentation

- [User guide](docs/user-guide.md) · [Руководство пользователя](docs/user-guide.ru.md) · [Known issues](KNOWN_ISSUES.md) · [Changelog](CHANGELOG.md)
- [Questions people ask](docs/faq.md) · [Privacy](docs/privacy.md) · [Voice and glossary](docs/voice.md) · [Design system](docs/design-system.md) · [Brand](docs/brand.md) · [Third-party notices](THIRD-PARTY.md)
- [Contributing](CONTRIBUTING.md) · [Architecture](docs/architecture.md) · [Data model](docs/data-model.md) · [API](docs/api.md)
- [Environments](docs/environments.md) · [Configuration](docs/configuration.md) · [Deployment](docs/deployment.md) · [Release process](docs/release-process.md)
- [Runbooks](docs/runbooks/) · [ADRs](docs/adr/) · [Decision log](docs/decision-log.md) · [Test data](docs/test-data.md)

## Build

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
| `npm test` | Unit tests (995) |
| `npm run test:coverage` | Unit tests with V8 coverage gates |
| `npm run test:e2e` | Playwright scenarios (reuses a cached Chromium when available) |
| `npm run check` | Build + coverage gates |
| `npm run budget` | Bundle-size budgets |
| `npm run docs:check` | Documentation consistency check |
| `npm run docs:html` | Generate HTML docs into `dist/docs/` |
| `npm run release` | Build a versioned zip and SHA-256 checksum |

## Test

```bash
npm test           # 995 tests, about 2 minutes (the scene renders every preset and finish)
npm run test:coverage
```

Sixty-five suites run in jsdom through Vitest and Testing Library:

| Suite | What it holds down |
| --- | --- |
| `data.test.ts` | the sample archive: unique ids, real dates, valid kinds, ratings in range, shelves pointing only at objects that exist |
| `room.test.ts` | `normalizeRoom` (legacy saves, clamps, bad values), `planForItems`, presets, shelf sets, `platformOf`, legacy layouts |
| `layout.test.ts` | which shelf stands in which bay, how the rest of the library is shared out, empty bays, two cases, nothing lost |
| `hooks.test.tsx` | the focus trap (Tab wraps, focus returns to the opener, empty dialogs) and the incremental list (step, reset, no IntersectionObserver) and the card window (first screen, scroll, overscan, reset) |
| `shelf.test.tsx` | the flat shelf: spines, decor variants, drag-to-rearrange, the empty-shelf prompt, cover fallback |
| `scene.test.tsx` | the 3D room rendered headlessly with `@react-three/test-renderer`: every preset, style, finish, board, wall, light, arrangement, prop and figurine, hovering and clicking a book, dragging furniture and small objects, frame-by-frame animation, the textures, the hour clock, a sweep of layout sizes, and the no-WebGL fallback |
| `library.test.ts` | notes and quotes (cleaning, ids, counts, excerpts, dates), tags (one spelling per tag, the cap, counts, suggestions) and series runs (reading order, gaps, the next unread volume, grouping) |
| `import.test.ts` | the CSV reader (quoted commas, doubled quotes, newlines in a cell, BOM), Goodreads and Letterboxd mapping, series titles, slugs, and merging an import without duplicates |
| `app.test.tsx` | the whole app: navigation, search, filters, sorting, the item card, adding and removing, shelf CRUD, filling a shelf, drag reorder, keyboard shortcuts, light and dark themes, archive export/import, empty states, notes and tags on a card, the series run, the CSV import flow, and every control in the room panel |
| `app-flows.test.tsx` | the paths a visitor actually walks: every sort order, arrow keys across the grid, quick actions on a card, bulk shelf and tag, saved views, the command palette, diagnostics, ISBN placeholders, the trash, snapshots, merging an import, the theme and text size, libraries and room looks, the offline pill and the search history |
| `item-sheet.test.tsx` | the add/edit sheet on its own: saving new and edited objects, validation, the duplicate offer, the barcode scanner and a refused camera or clipboard |
| `room-list.test.tsx` | the room written out as a list: shelves and unplaced objects, focus on open, arrow/Home/End walking, opening a card and closing the list |
| `debouncedWrite.test.ts` | coalescing bursts of saves, flushing on demand, on `pagehide` and on a hidden tab, and the zero-delay test mode |
| `storageEstimate.test.ts` | reading `navigator.storage.estimate()`, surviving a refused estimate and printing byte sizes |
| `boundary.test.tsx` | the room error boundary (a failed chunk shows a retry that reloads) and the loading placeholder |
| `ambience.test.ts` | the sound engine: every soundscape starts and stops, volume, an unsupported browser, and a second play not stacking two graphs |
| `ambience-player.test.tsx` | the header player: choosing a sound, a blocked autoplay, the volume slider, persistence across pages, both themes and the phone popover |
| `import-panel.test.tsx` | the CSV preview: an empty choice, a refused file, a non-Error failure, a long run with skipped rows, an empty preview and the commit |
| `series-board.test.tsx` | the runs board: no runs, the first volume when there is no next one, and a long list of gaps |
| `room-shell.test.tsx` | the shell around the room: the three panel tabs, undo by button and by ⌘Z, photo mode, the tour on first visit and its three ways out, chips with counts, a long title on a print |
| `photo.test.ts` | the printed photo: the caption maths, a title that has to shrink to fit, a canvas with no 2D context, the share sheet, the download fallback and a name that is safe for a file system |
| `webgl.test.ts` | the WebGL probe: a browser without it, one that answers, and one that throws |
| `covers.test.ts` | the cover lookup: every kind and its catalogs, both print search urls, what Open Library and Google Books send back, dedupe, the week-long cache, a dead request and a hanging one |
| `cover-field.test.tsx` | the picker itself: the url box, the search for every kind with its catalog names, no title no search, picking a candidate, a thumbnail that steps down before it is dropped, a double click and an offline click |
| `details.test.ts` | the work lookup: the search fields, subjects turned into a genre, markdown turned into an annotation, the ranking, the blurb request, the week-long cache, the free catalogs for films, series, games, music and manga, and the rule that only empty seats get filled |
| `detail-lookup.test.tsx` | the automatic fill: a film filled from Wikipedia, silent until the title changes, an exact match written at once, a near match offered in one line, undo, revising what it wrote itself, and a dead network |
| `providers.test.ts` | the free keyless catalogs: AniList, TVmaze, iTunes, Wikipedia, CheapShark and Google Books metadata, their URL builders, parsers, malformed payloads and the merge rules |
| `presence.test.tsx` | the exit beat: a value held while it fades, a return in the middle of it, one that never opened, and the focus pill's own countdown, break, stop and cleared interval |
| `render-cost.test.tsx` | what the room is allowed to redraw for: equal props reaching a memoised scene, typing in a form leaving it alone, calm and phone post-processing, pixel ratio, the stray-book anchor, and the camera's tone mapping |
| `sheet-modal.test.tsx` | the add/edit/shelf/fill sheet: each face renders its own fields, validation messages, duplicate notice, paste and lookup wiring, and closing without saving |
| `jsonCache.test.ts` | the week-long store both lookups share: the TTL, broken entries, clearing only its own keys and a store that refuses to write |
| `audit-modules.test.ts` | the new plumbing: hash routes and titles, a store that refuses to write without taking the app down, the one search over the whole archive, CSV export, the reading goal, the backup reminder |
| `audit-components.test.tsx` | the surfaces added after the audit: the top error boundary, the confirmation, the goal card, the phone bar, the search page and the shortcut sheet |
| `audit-extras.test.ts` | the finishing touches: status history, the finishing streak, and the interface language |
| `audit-pass3.test.ts` | the second pass: snapshots, trash, saved views, ISBN and form checks, service exports, goals and the dictionary |
| `audit-pass3-components.test.tsx` | the new surfaces: goal fields, the reading journal, collector facts and the About page |
| `audit-pass3-app.test.tsx` | the running app: full addresses, search history, clearing data, translation, trash, saved views and bulk Undo |
| `audit-pass4.test.ts` | central configuration, the update bridge, typed fixtures and shared API parsers |
| `audit-pass4-components.test.tsx` | the update banner, the first-run guide and the documented About page |
| `audit-pass4-app.test.tsx` | onboarding, build identity and every documented export button in the running app |
| `e2e/*.spec.ts` | real-browser smoke, deep links, Russian locale, corrupt storage, offline cache, import and onboarding |

Coverage is measured with V8 and gated in `vite.config.ts` at 95% statements, 95% lines, 90% branches and 90% functions, with tighter floors for `src/lib` (100% functions), `src/components` (100% functions, 85% branches) and `src/data` (100% on every count). The current run reports **96.43% statements, 90.75% branches, 96.46% functions and 98.9% lines**. The only part not exercised is mounting a real `<Canvas>` — the local headless environment has no GPU, so the scene graph is rendered headlessly and the WebGL fallback is tested instead. Playwright smoke tests in `e2e/` exercise the real browser bundle. The headless renderer's WebGL stub returns nothing from `createFramebuffer`, which three then uses as a `WeakMap` key; `scene.test.tsx` hands it a fresh object per call, so the shadows' offscreen pass runs instead of throwing inside `useFrame`.

## The second audit, closed

Everything the second audit asked for is now in the app:

- **Mobile navigation** no longer offers Favorites; that screen never existed and the 5★ filter does its job.
- **Russian is a real translation.** Nearly 1,000 interface strings are covered, including plural forms and the room controls; object titles, notes, tags and anything you wrote stay as you typed them.
- **Bulk edits are undoable and leave a status trail**, and a bulk removal asks first.
- **The whole view is in the address**: kind, status, tag, year, genre, shelf, 5★, sort and query survive a reload and Back. Typing in search no longer fills the history with one entry per keystroke.
- **Clear local data** also resets language, text scale, saved views, trash and the emergency snapshot.
- **Home** shows one progress block and a "Finished this week" panel; the backup banner is compact and can be dismissed for the session.
- **About this archive** opens a real page explaining where the data and covers come from.
- **Goals** count manga and comics, and can add page, minute and series targets.
- **Saved views, Recently removed, an emergency snapshot and a journal with page-numbered thoughts** are in place.
- **Multiple genres, custom fields and form validation** keep a large import tidy; a pasted ISBN list is checksummed before it becomes a placeholder.
- **Goodreads and Letterboxd CSV export** mirror the importers. The service worker caches covers and fonts, not just the app shell.
- **Scan barcode** only appears when the browser actually supports `BarcodeDetector`.

## The documentation and delivery pass

The third audit (items 761–779) is closed in [docs/audits/audit-761-779.md](docs/audits/audit-761-779.md). In short:

- **README** no longer contradicts itself; numbers are generated from the current build and every claim has a source.
- **Contributor and user docs** are separated: [CONTRIBUTING.md](CONTRIBUTING.md), [docs/user-guide.md](docs/user-guide.md), [docs/user-guide.ru.md](docs/user-guide.ru.md), [KNOWN_ISSUES.md](KNOWN_ISSUES.md) and [CHANGELOG.md](CHANGELOG.md).
- **Architecture, data model, API, environments, configuration, deployment, release and test data** have their own pages in `docs/`; ten ADRs and nine runbooks record the reasoning and the operational steps.
- **CI** runs build, 65 suites, coverage gates, docs consistency, production audit and 40 Playwright scenarios on every push. The release workflow stamps the build, packages a versioned archive with a checksum and keeps the previous artifact.
- **Configuration** is centralised in `src/config.ts` with defaults and `VITE_*` overrides; no address or limit is hard-coded in a feature module.
- **Recovery** now has a confirmed snapshot restore, a first-run guide and a service worker that precaches hashed assets, stamps its cache with the build ID and announces updates in the UI.

## The twenty-feature pass

Twenty additions, all local and offline, sit on top of the archive:

- **Share into Memento** — a link shared from another app opens the add form pre-filled; the manifest declares a `share_target`.
- **Paste from clipboard** — the add form recognises an ISBN, a link or a “Title — Creator” line and fills what it can.
- **Barcode scanning** — still gated on `BarcodeDetector`, and now covered by its own tests.
- **Multi-select bulk actions** — select all, set status, shelve, tag, remove, with Undo and a status trail.
- **Command palette** — ⌘P / Ctrl P runs every screen and action; arrow keys move, Enter runs.
- **Year in review** — finished objects, pages, five-star favourites, top genres and creators, plus a shareable summary.
- **Reading velocity** — pages a day over the last month and an estimate of days to finish what is open.
- **Roulette** — “Pick for me” chooses something from Up next and opens it.
- **Notes with small formatting** — **bold**, *italic*, `code` and `[[links]]` to objects; notes render as rich text everywhere.
- **Wishlist** — a separate list with prices and a “Pick a gift” picker; toggle it from any object card.
- **Several libraries in one browser** — save the current library under a name, open it, or remove it with Undo.
- **Focus log** — completed focus sessions are kept as dated minutes and counted in the year review and goals.
- **Calibre CSV import** — titles, authors, tags, ISBNs and publishers map straight into the archive.
- **Fuzzy search** — a typo no longer hides an object; edit-distance fallback runs when exact matches are absent.
- **Accessibility switches** — high-contrast theme and easy-reading type, persisted with the archive.
- **Encrypted backup** — Web Crypto (PBKDF2 + AES-GCM) export, passphrase-protected import and a diff preview before restoring.
- **File handling** — archives handed over by the operating system open directly; the manifest declares `file_handlers`.
- **Reading challenges** — create a tagged challenge, share it as a JSON file, import a friend’s, watch the progress bar.
- **Room looks** — save the current room arrangement under a name and apply it later; dragging books between bays and seasonal decor were already there.
- **Local librarian** — recommendations computed from your own ratings, genres and tags, with the reason shown next to each pick.

## The Room (Three.js)

The landing page is a full-height 3D room rendered with **three.js**, **@react-three/fiber** and **@react-three/drei**:

- Floor-to-ceiling walnut cabinet with five shelves, crown moulding, plinth and warm LED strips — or two independent cases of different style, height and shelf count
- Bays sized to what they hold: a compartment of 12-inch sleeves stands taller than one of slim cases, so the shelf rhythm follows the library instead of a fixed grid
- The case is your shelves: bay one holds the first shelf you keep, bay two the second, and the books inside a bay stand in the order you dragged them on the My Shelves page — rename a shelf and the chip under the room changes with it
- A bay with no shelf of its own takes the rest of the library, one kind per bay, so nothing you own is left off the shelf
- Every item from the collection is placed on a shelf as a real book: page edges, leaning books, vinyl sleeves and face-out display copies with the **real cover artwork** loaded from the item's cover URL
- Spine design system: four families (manga bunko, classic cloth-bound, modern flat, dark cinema) with publisher marks, volume numbers, foil rules and star stickers, so each item looks like a distinct edition rather than a coloured block
- Series runs: filler volumes are generated as matching collected editions (shared design, numbered 01–07, mostly cream cloth with the occasional full-colour spine) to give the dense, lived-in look of a real manga wall
- Shelves fill edge to edge: the books you own are split into a few clusters and the space between them is handed to those runs, so a bay holding ten of your books and one holding thirty both read as a full shelf — your things sit in it, not stacked against the left post
- A gap too narrow for a run of books is shared out between the spines instead of being left as a hole, so a shelf never shows bare wood in the middle
- On the flat pages the shelf is filled the same way: nine books, then the plant and the framed print, then the dashed place kept for whatever you find next — pinned to the right edge, where it reads as room to grow rather than a gap
- Filler cases carry printed spines too — dark board, publisher band at the head, title down the face, a paper label and a barcode stub at the foot — so an anonymous run of films or games never reads as a block of coloured plastic next to the real box
- Physical media, not just books: 12" sleeves with the record sliding out and its label showing, slim DVD/Blu-ray cases, game boxes with a platform band (PS5, PS4, Xbox, Switch, PC, retro) sized by platform, standing cartridges, a disc on an acrylic stand, a stack of cases and a leaning vinyl corner
- Lived-in objects: potted plant, framed print, candle, stacked books, figurines, rug, stool, floor lamp and a daylight window
- The small objects belong to the shelf they sit on: manga bays collect chibi figures, film bays robots, game bays mecha, and music bays plush toys — each with its own palette. On the flat pages the decor follows the same idea: a plant in the reading room, a framed cover for manga and film, a candle for games, a stack of cases for records.
- Procedural wood, plaster, plank and rug textures — no external 3D assets
- Soft shadows, ACES tone mapping, warm point lights and a camera that frames the cabinet on any screen
- Clicking a shelf chip flies the camera to that shelf; opening an item leans in closer; dragging cancels the flight
- **Find on the shelf** — from any item's card, the room takes over, flies to the bay that holds it and pulls that one book forward under a warm lamp; clicking empty space or another chip puts everything back; the same card also links the other way, to the book on your flat shelf
- Click any of your books to open its detail panel; drag to orbit the room; hover a book to pull it slightly off the shelf

### Customisation

The **Customize** panel changes the room live and saves the choice in `localStorage`. It is four tabs — *The case*, *The room*, *The shelves* and *The rituals* — with a fixed head and footer:

- **Light or dark** — a daylight room of parchment and walnut, or the same room after dark in espresso and candlelight; the choice is saved and applies to every screen
- **Start from a preset** — six ready-made rooms: warm walnut, white minimal, dark study, reading nook, little atelier and open studio
- **How many cases** — one case, or two side by side: ten compartments in all
- **Editing** — with two cases you pick which one the next controls apply to; each case keeps its own settings
- **Cabinet style** — classic case (closed carcass, crown, plinth), open frame (thin posts, no back), ladder (two rails leaning on the wall, boards riding them: they step back and shallow out toward the top, stand on the floor, no plinth) or floating (wall-hung boards, no frame at all)
- **Frame colour** — walnut, oak, ash, white, sage, ink, mahogany, birch, teal, terracotta, navy or blush
- **Shelf boards** — match the frame, bleached, painted white or deep stain
- **Shape** — 3, 4 or 5 compartments per case, and a height slider from 78% to 114%, so a tall case can stand next to a low one
- **Wall colour** — warm plaster, sage, clay, dusk blue, linen, olive or plum haze
- **Light** — candlelight, daylight or late evening
- **How the books sit** — airy or packed, and ordered mixed, by spine colour or by height
- **The shape of a book** — even spines, or real shapes with thickness from the page count, height from the format and a soft cover on the thin ones; and whether books lie upright, in a short pile at the end of a shelf, or in longer piles
- **A shelf of covers** — a chip per bay turns it into a display: three, four or five of its best-rated books stand face out, and the rest of that shelf lies in a pile beside them
- **Shelf layout** — four ready-made arrangements (every shelf, reading room, media wall, display); they decide which of your shelves stand in the case and in what order, never the furniture
- **What goes where** — each bay shows one of your shelves, the rest of the library, or nothing. The kind beside the name is read from what is actually on that shelf — put nine films there and the bay becomes a film bay — and the row holds a 0–3 figurine stepper. Next to it a button picks the figure itself: chibi, robot, cat, astronaut, totem, plush, dinosaur, ghost, mushroom, rocket, bird or chess, or `auto` to let the kind of shelf decide. A shelf can only stand in one bay, so picking one that is already there swaps the two, and the panel warns when the case has no room left for a shelf
- **Side panels** — bare, framed posters or a scatter of stickers; with the open, ladder and floating styles the art moves to the wall beside the shelf
- **Beside the cabinet** — an empty spot, a plant, a floor lamp, a stack of books, a record crate, a stool with books, an armchair, a wingback, a side table, a globe, a floor clock or a pouf, chosen separately for the left and right side. Drag any of them across the floor to place it: the move is a ray onto the floor plane, clamped to the space beside the case, rounded to 2 cm steps and saved with the room, while orbiting is paused for the duration of the drag. **Tidy up** puts both sides back at the origin
- **Space** — full room or wall only
- **Export / Import** — the whole room as a JSON file
- **Undo** — the arrow beside the panel title, or ⌘Z, steps back through the last 24 looks; *Reset the room* is no longer a one-way door

Stored configs from older versions are merged with the defaults on load, so existing rooms keep working.

## The sound of the room

A small player sits in the header, above every page, so the atmosphere follows you out of the room and back:

- **Five soundscapes** — rain, fireplace, vinyl, café and forest, plus Quiet. Nothing is downloaded: each one is a loop of noise generated in the browser and shaped by its own filters, level, slow drift and the odd crackle, pop, cup or bird.
- **A volume slider** from 0 to 100%, remembered alongside the chosen sound in `localStorage` (`memento-ambience` and `memento-ambience-volume`).
- **A gentle hand-off** — browsers that block audio until a gesture keep the choice and show a tap-to-resume hint; browsers without Web Audio say so and stay quiet. Starting another sound never stacks two graphs, and the engine is disposed when the app leaves.
- **Fits the room** — the same player in light and dark, and on a phone the popover is pinned below the header instead of covering it.

## The look of the shelves

A pass over the room's materials, light and small objects, so the shelf reads as a shelf you would want to stand in front of:

- **Post-processing** — a light bloom picks out the LED strips, the window and the lamp; a vignette closes the corners; a fine grain sits over everything; a gentle depth of field softens the back wall. Bloom is half-resolution and the depth of field is switched off on phones, where the shadow samples also drop.
- **Spines with a surface** — each book is either cloth or a glossy edition: cloth gets a sheen and high roughness, gloss gets a clearcoat and a little metalness, so some spines catch a highlight and the row stops reading as flat colour bars. Titles are letterpressed into the texture, and anisotropy is doubled so they stay crisp at an angle.
- **A shelf that has been lived on** — spines sit at slightly different depths, a few lean, one in four carries a ribbon bookmark, and where a bay ends early a short stack of books lies flat instead of leaving a hole.- **A window, not a white rectangle** — a painted sky with a line of distant trees, a pair of linen curtains on a brass rod, and a soft wedge of light falling into the room. A cool fill from the window side keeps the warm room from going flat.
- **Records with grooves** — the disc is a clearcoated, metallic surface with a concentric bump map, sitting on a paper inner sleeve, so it catches the light the way a record does.
- **Figures with a finish** — matte vinyl, glossy ceramic and a translucent ghost, each with a soft contact shadow so it stands on the board instead of floating.
- **Wood and brass** — the grain is a bump map now, not just a colour, and the picture light, curtain rod and lamp carry brass metalness.
- **Air** — a few dozen dust motes drift through the light; the camera breathes by a fraction of a degree when it is at rest.

All of it is still procedural: no downloaded models, no image maps beyond the covers. The only new dependency is `@react-three/postprocessing` (with `postprocessing`), loaded with the room chunk.

## The shape of a book

Until this pass every spine was the same slab with a little jitter, so a shelf read as a picket fence. The row now has a silhouette:

- **Thickness from the page count.** `pagesOf` reads the last number in `412 / 604`, so manga's `Chapter 112 / 349` works too. `thicknessOf` maps it to 15–64 mm: a pamphlet is a slip, a 700-page doorstop is a brick. A book with no page count falls back to a seeded width, so imported items still vary.
- **Height from the format.** `formatOf` puts every book in one of three classes — pocket, standard, tall — from a hash of its id, so the height never changes between visits. A thin tall book next to a thick pocket one is the point.
- **Soft covers.** A comic, or anything under about 30 mm, gets a matte sheen, no clearcoat, and two thin cover boards that stand proud of the paper and bow a fraction of a degree. Hardbacks keep the glossy or cloth finish they had.
- **Piles of real books.** The books that lie flat at the end of a bay are now the shelf's own items, not a decorative prop: each one is a box with the cover facing the ceiling, the pages at the long edges and the spine colour toward the room. They are clickable, they open, and the pile never grows past 20 cm or past the bay. `pileSize` decides how many: two to four for *A few*, three to six for *Piles*, none below six books on a shelf.
- **A shelf of covers.** A bay can be turned into a shop window: three to five of its best-rated books stand face out on their easels, spread across the bay, and whatever is left of that shelf lies in a pile at the right-hand end. Nothing is lost — the covers and the pile are the same items, just shown differently.

All three are settings, in **The shelves** tab: `Even spines` / `Real shapes`, `Upright` / `A few` / `Piles`, a chip per bay to turn it into a display, and `3 / 4 / 5 covers`. The middle shelf of the first case opens its covers out of the box, so the idea is visible before you go looking for it. Everything is stored in `RoomConfig`, normalised on load, and travels with the export.

## The screen around the room

The room itself is only half of the experience; the frame around it had grown a fifteen-section scroll, a 7px type floor and a phone layout with a field of empty floor in it. This pass fixed the frame.

- **Three tabs, not fifteen sections** — the panel is now *The case* (presets, style, colour, boards, height), *The room* (walls, light, art, furniture, space) and *The shelves* (how the books sit, layout, what goes where). The head, the tab bar and the footer stay put; only the body scrolls, so the export buttons are always where you left them.
- **The panel no longer hides what you are editing** — the camera reads the panel's width and slides the room to the left of it, so the cabinet stays fully in view while you change its finish.
- **A phone frame that earns its pixels** — a square cabinet in a 1:2 frame can only fill about half the height, so the portrait camera zooms the projection instead of backing away into empty floor. The whole case stays visible, with the rug at the bottom edge.
- **A type floor** — the panel used to run from 7px to 10px. Labels are 10.5px, values 11px, and the muted ink was darkened to stay readable on parchment.
- **Photo mode** — the compass and camera in the corner: the camera hides the interface, composites the frame onto a cream print with a brass rule, the light and month as a kicker and the shelf name in italic, then hands the PNG to the share sheet on a phone or downloads it on a desktop.
- **Undo** — the last 24 looks are kept, so a preset or *Reset the room* is no longer a one-way door. The arrow in the panel head and ⌘Z both step back; a drag of furniture or of a little object adds one step to the stack, not one per pointer move.
- **A welcome that leaves** — the old line of instructions sat in the corner forever at 9px. Three steps now show once (look around, everything is clickable, make it yours), then live behind the compass. It never opens on top of a card, and it does not appear at all when the browser cannot draw the room.
- **Shelf chips as a rail** — each chip carries the number of objects on that shelf; the rail scrolls with a fade instead of wrapping or being cut off.
- **Loading and failure as screens** — a four-shelf skeleton of book-shaped bars while three.js arrives, and a drawn shelf next to the message when WebGL is off, with a retry.


## A room you want to stay in

The last pass fixed the frame around the room. This one is about the room itself: it now has weather, an hour, a few small habits, and somewhere to sit down.

1. **The window keeps the hour** — the view changes with the light: an afternoon sky, a golden hour with the sun low over the rooftops, or a deep blue night with a moon and stars. A transparent layer of clouds drifts across the glass; the hills and rooftops give the view a middle distance.
2. **Weather follows the sound** — choose *Rain* in the player and it rains outside: streaks run down the pane, the sky greys over, the light shaft cools and dims, and the patch on the floor fades to almost nothing. The choice is remembered, so the room opens to the weather you left it in.
3. **A window with thickness** — jambs, a head and a stone sill turn the pane from a picture into an opening. A small plant and a candle have been left on the sill, and the candle flickers with the rest. The vase and photograph that live there now can be moved by hand.
4. **Sunlight you can see** — a soft parallelogram of light falls across the boards, with the glazing bars cut out of it. It is long and warm at dusk, short at noon, faint at night and almost gone in the rain.
5. **Light with a halo** — the floor lamp now has a visible glow around the shade and a pool of warm light on the floor beneath it. The candle flames breathe instead of burning at a fixed intensity.
6. **Dust, not glitter** — the old field of sparkles is gone. A few dozen motes drift slowly down through the wedge of light from the window, swaying a little as they fall.
7. **The room breathes** — curtains move by a couple of degrees, the leafy plant leans in the same slow rhythm, and steam rises off the cup on the low table beside the rug. Everything stops when the room is calm.
8. **A cat on the rug** — she sleeps, breathes, flicks an ear and curls her tail; click her and she lifts her head before going back to sleep. The panel's *A cat on the rug* switch removes her if you would rather have the rug to yourself.
9. **Take a seat** — the armchair button in the corner (or **S**) settles the camera low and close, looking up into the shelves with a slower breath; the orbit limits open up so you can look at the top rows. **Esc**, the same button, or the *Stand up* pill brings you back.
10. **Calm the room** — a switch in the panel drops bloom, grain, depth of field, drifting dust, flicker and sway, and lowers the shadow and pixel resolution. It also turns itself on when the system asks for reduced motion or the machine reports few cores or little memory.

There is also a *Match the clock* button beside the light choices: it picks daylight before 16:00, candlelight until 20:00 and late evening after that, including the matching view outside. The pure helpers for the hour and the sky live in `src/room/config.ts`; the comfort decision lives in `src/lib/comfort.ts`.

## The room keeps its own time

That pass gave the room weather and a place to sit. This one gives it a calendar and a few habits of its own.

1. **A clock that actually ticks** — the standing clock's hands follow the real hour and minute every frame; a small tab in the corner shows the hour the room is living in, even when you have chosen a different one.
2. **Seasons outside** — the trees beyond the glass bloom in spring, deepen in summer, turn amber in autumn and stand bare in winter. The season follows the date; *Outside the window* in the panel lets you keep one for yourself.
3. **The glass looks back** — after dark the pane catches a faint reflection of the lamp and the shelves, so the window is not a flat picture at night.
4. **Leaf shadows** — the plant on the sill throws slow, moving leaf shapes across the plaster beside the window. They stop with the rest when the room is calm.
5. **An hour you can move** — the light buttons still work, but there is now a scrubber from 00:00 to 23:00. Dawn and dusk are a real crossfade of two skies and an interpolation of the light, not a jump between three presets. *Match the clock* returns to real time.
6. **Signs of someone living here** — a book lies face-down on the rug, a folded throw rests on the boards and a small photograph hangs next to the print. Their colours come from the three newest objects in your library, so the room quietly takes on the colours of what you keep.
7. **Sounds for small actions** — opening a card rustles a page, petting the cat brings a low purr, and taking the chair gives a soft creak. They are synthesised in the browser, follow the sound switch and keep silent when the room is calm or quiet.
8. **Just be here** — the crossed-eye button in the corner (or twenty seconds without moving) lets the controls step back; the room, the sound and the cat stay. Any movement wakes it, and so does **Esc**.
9. **Look out of the window** — click the glass and the camera flies right up to the frame, with a *Back to the shelves* pill to return. This is also how the view becomes reachable on a phone, where the window normally sits outside the portrait frame.
10. **Small things stay small** — the new hour, season and quiet cues are stored with the room, survive export and import, and undo with the rest of the customisation.

The pure hour and season helpers are in `src/room/config.ts`; the small sounds are in `src/lib/feedback.ts`.

## The sound gets a body

This round connects what you hear to what you see, and makes the shelves something you can touch.

1. **A hearth for the fireplace** — choosing *Fireplace* builds a small brick hearth in the room: logs, breathing flames and light that flickers across the floor. Calm mode holds the flame still.
2. **A turntable for the vinyl** — *Vinyl* puts a record player on its own little table; the platter turns only while the record is playing.
3. **Boughs for the forest** — *Forest* puts swaying leaves against the glass, so the sound has a source outside as well as inside.
4. **Weather with a season** — winter drops slow snow past the pane, autumn sends amber leaves down, spring scatters petals; summer keeps the clear view. Rain still takes precedence.
5. **Books can be moved in the room** — drag a book left or right to put it in the neighbouring compartment. Its shelf membership follows it, and **⌘Z** steps the whole move back.
6. **A card that stays beside the room** — opening a book from the 3D room opens its card as a right-hand sheet instead of a centred modal; the camera leans in and the room remains visible.
7. **A click is still a click** — a book that was only tapped opens normally; only a real horizontal drag counts as a move.

## The little rituals

This pass makes the room feel lived in, and puts every new behaviour behind a switch in the panel's fourth tab, *The rituals*.

1. **Things you can pick up** — the cup and notebook on the low table, and the vase and photograph on the window sill, can be dragged to a new spot. Ray-to-plane movement is clamped to each surface, rounded to 2 cm, saved with the room and undone with **⌘Z**. *Move them by hand* switches it off; *Put back* returns all four to their places.
2. **Light under the boards** — a thin warm strip under every compartment, with an under-board wash and its own point light. *Off*, *At night* (the sky decides) or *Always*. The strip is brighter on the shelf you are looking at.
3. **What is in the cup** — coffee, tea or cocoa changes the colour of the liquid. Steam can be switched off, and *Morning breath* makes it thicker between six and ten; a chosen hour in the panel changes it with the room.
4. **Paw prints on the rug** — petting the cat leaves a pair of soft prints that fade over a chosen number of seconds. The switch removes them, and the fade slider runs from 8 to 60 seconds.
5. **A quiet 25/5 rhythm** — the timer button in the room's corner starts a session and shows the countdown with the number of completed sessions. Work and break lengths are adjustable; *Dim the light*, *Quiet the sound* and *A soft bell* can each be switched off. The ambience volume is lowered without changing the saved setting, and the count travels with the exported room.

The pure helpers (`glowAtHour`, `isMorning`, `smallShiftAfterDrag`) and all new defaults live in `src/room/config.ts` and `src/Room3D.tsx`; the focus state and the bell live in `src/App.tsx` and `src/lib/feedback.ts`.

## Notes, tags and runs

The catalogue card is only the start. Every object can carry the things that actually make a library yours:

- **Notes and quotes** — keep a thought, or a line you did not want to lose, with an optional page, chapter or timecode. Quotes are set in the serif face and marked as quotes; notes stay plain. Both are stamped with the day you kept them, and both are searchable from the top bar, so half a remembered sentence is enough to find the book again.
- **Tags** — free-form labels, stored lower-case and de-duplicated, with a cap of twelve per object. The card offers the labels the rest of the library already uses, so the vocabulary stays small instead of drifting into `sci-fi`, `scifi` and `science-fiction`. The library pages get a label row built from your ten most-used tags; click one to narrow the page, click it again to clear.
- **Series and volumes** — an object can name its run and its number. The card then shows the whole run in reading order, which volumes are read, which are missing, and a **Next up** link to the first unread volume after this one. The Collections page gathers every run with more than one volume into a board of its own, with a spine-by-spine progress bar and the gaps named.
- **Reading dates** — every pass through an object keeps its own started and finished dates, so a second reading sits beside the first instead of overwriting it.

The sample archive ships with this already filled in: seven manga runs, dozens of labels and a handful of real quotes, so the features are visible on first run rather than waiting for you to type.

## What the archive remembers

The tracker had fields it never showed. This pass gave them somewhere to go:

- **Status, in one click.** Library pages carry a row of chips above the labels — *Everything · Reading now · Up next · Finished · Dropped* — each with a count scoped to the page you are on, not the whole library. Clicking one narrows the grid, clicking it again lets go, and changing room clears it.
- **Dates that sort.** Every object now stores `addedAt` as a real ISO day. *Recently added* sorts by it (new objects get a timestamp the moment they are saved), the sample archive is read from its old `Nov 28` labels once on load, and a label that would land in the future is folded back to today so nothing arrives ahead of time. The card's date is written from the same day, so the two can never disagree.
- **A timeline.** A new page gathers every start and every finish into years and months, with what each year held (`32 finished · 60 started · 9,517 pages`) and the average reading speed across the archive. A row opens the object it belongs to.
- **Reading speed.** With a page count and a pair of dates, the card works out pages a day — `29 pages a day · 21 days` — and the same figure feeds the timeline's average.
- **Pages and the slider agree.** The card shows `Page 302 of 604` beside the progress bar. Type a page and the percentage follows; drag the slider and the page number follows; either way the `412 / 604` string in the archive is rewritten, so the stored text never drifts from the bar. Books added by hand now have a **Pages** field, so the loop works from the first day.
- **Re-reads.** A card lists every pass through the object with its own dates, marks the latest as current, and offers *Add another reading* (which starts a fresh pass today and puts the object back into *Reading*) and *Finished today*. Deleting a pass leaves the others untouched; the old single pair of dates is read as the first pass and kept in step with the latest one.
- **Notes you can change.** A kept line can be edited in place — the text, the page or timecode, and whether it is a quote — with save and cancel, instead of delete-and-retype. An empty edit is ignored rather than erasing the note.
- **A page for the notes.** *Notes* gathers every line in the archive, with counts of notes, quotes and the objects they came from, a search that reaches into the text, and filters by kind. A row opens the object, where the note can be changed.

## Importing a shelf

**Settings → Bring a shelf over** takes a CSV export from **Goodreads** (`goodreads_library_export.csv`) or **Letterboxd** (`watched.csv`, `ratings.csv`, `reviews.csv`):

- the header decides which service wrote the file, and a file that is neither is refused with a reason rather than half-imported
- Goodreads: title, author, rating, shelf → status, page count, year, date read, review, private notes and bookshelves → tags. `Dune (Dune, #1)` is split back into title, series and volume
- Letterboxd: name, year, rating (half stars round to the nearest whole), watched date, review and tags
- the file is previewed before anything is written: how many objects are ready, how many rows were skipped, and the first three titles
- importing twice does not double the shelf — a known title is enriched instead (rating if you had none, tags merged, notes appended)

## Finding a cover

The add and edit forms used to ask for a picture by hand — an image URL, or a stock photograph if you left it empty. Every kind now finds its own from free, keyless catalogs:

- **Find cover** under the URL box asks the catalogs for the kind at hand. Books and comics use **Open Library**, topped up with **Google Books** when fewer than three hits come back. Manga asks **AniList** first and tops up with Open Library and Google Books. Anime uses **AniList**; TV series merge **Wikipedia** and **TVmaze**; films use **Wikipedia**; games merge **Wikipedia** and **CheapShark**; music albums merge **iTunes** and **Wikipedia**.
- the results arrive as a row of thumbnails with the year or provider under each; a click writes the full-size URL into the field, and the picked one is marked. The URL box stays, so a paste still works and so does a cover no catalog knows.
- every kind has a free, keyless index behind it; `canLookUp` in `src/lib/covers.ts` is the one place that decides.
- the answer is cached in `localStorage` for a week, keyed on the cleaned title, author and kind, so the second look at the same object is instant and the APIs are not asked twice.
- nothing here is allowed to fail loudly: a dead request, a timeout, a refused store or a cover that will not load all end in "no candidates", and the form still works. A thumbnail that 404s steps down to the full image first, and only then leaves the row.

The lookup runs in the browser with no key and no proxy — all of the catalogs are public endpoints with CORS enabled, so the offline story is unchanged: no connection, no suggestions, everything else keeps working.

## Filling the card

A cover is only one of the things a form asks for. Type a title, pause, and the rest arrives on its own — there is no button to press.

- **the trigger is a still title line.** The lookup waits 800 ms after the last keystroke, needs at least three characters, and never fires twice for the same title and author. Editing an item that is already complete asks nothing at all — `wantsFilling` is checked first.
- **it writes by itself only on an exact title match.** *Piranesi* fills the card; *Piranesi: a novel* does not, because the answer is not the question. Anything less certain becomes one quiet line — "4 matches for “Dune” · Choose" — and the rows (title, author, year, pages, genre) appear only when that line is clicked.
- **every fill can be taken back.** The note says what changed and by which work — "Filled from “Dune” by Frank Herbert · year, pages, genre, description, cover" — with **Undo**, which restores exactly the seats the lookup took, and an edition count that opens the list. Choosing another edition revises only what the lookup itself wrote, so your own typing is never overwritten.
- **only empty seats are filled.** A title you typed, a rating you chose, a description you wrote stay exactly as they are; `fillFrom` treats `Unknown creator`, `n.d.` and `Unsorted` as empty, because those are the form's own placeholders.
- **pages arrive as `0 / 272`** for print kinds, the read / total shape the card already parses — so the slider and the page field work on a book that was never opened. Films, series, games and albums leave the page field alone; TVmaze also fills the edition language when it is empty.
- **each kind asks its own free catalogs.** Books and comics use Open Library with a Google Books fallback; manga and anime use AniList; TV series merge Wikipedia and TVmaze; films use Wikipedia; games merge Wikipedia and CheapShark; music albums merge iTunes and Wikipedia. The catalog list sits under the cover picker, and the result note names the work it filled from.
- **genre is not the first subject.** Open Library's first subject for *Dune* is "Dune (imaginary place)", which is not a genre; the lookup scans the list for a genre it recognises (`genre:fantasy`, "Fiction, science fiction, general", "Ciencia-ficción") and falls back to the first clean subject only when it finds nothing.
- **the blurb** lives on the work for Open Library, so it costs one more request — and only when the description field is empty. AniList, TVmaze, Wikipedia and Google Books ship the description with the search answer. It arrives as markdown or HTML, so it is stripped and cut to 300 characters at a sentence where possible, at a word otherwise.
- **it stays quiet when it cannot help.** A dead network or an empty index leaves one muted line and a *Try again*, and the form works exactly as it did before.

The answers are cached for a week in the same store the covers use, so a second look at an object costs nothing.

## Lighter, and quicker to draw

A pass over weight and speed that takes nothing off the screen:

- **No animation library.** `framer-motion` is gone — 114 KB of the entry bundle for a handful of fades and slides. The same motion is now one block of `@keyframes` in `styles.css` (fade, rise, drop, panel, toast, side card), and `usePresence` in `src/lib/usePresence.ts` holds a closed surface for the 180 ms its exit takes, so the detail card, the form, the panel, the toast and the sound popover still fade out instead of vanishing. While leaving they carry `aria-hidden`, so a closing dialog is out of the accessibility tree at once. The entry bundle was cut by roughly 114 KB when the animation library was removed; the current size is recorded in the Delivery section and in `CHANGELOG.md`.
- **The focus timer ticks on its own.** `FocusPill` keeps its own second, so the whole app no longer re-renders four times a second while a session runs, and the session is a single timeout instead of a polling interval.
- **The room redraws only when something changed.** `Room3D` is wrapped in `memo`, the lists the scene is given are memoised, the callbacks handed to it are stable, and the hour it receives is rounded to five minutes, so a tick of the clock or a keystroke in a form no longer rebuilds the cabinet. `render-cost.test.tsx` counts the renders to keep it that way.
- **A toast gets its full time.** A second message cancels the first timer instead of inheriting its remainder, and the timer is cleared when the app leaves.
- **No dead code.** The album-spine branch in the room could never run — albums go through the face-out book — and is gone.
- **Dependencies.** `npm audit --omit=dev` reports 0 vulnerabilities; the toolchain moved to Vite 7 / Vitest 5 in the refactor pass and `npm audit` reports no vulnerabilities. React 19 and three 0.187 are deliberately left for a separate pass; see [ADR-0006](docs/adr/0006-no-major-upgrades.md).

## Everything the audit asked for

The second pass was driven by a full audit of the interface and the audience. The four things that broke the basic scenarios came first: **one search over the whole archive** (objects, notes and quotes, with its own results page and a real address in the hash), **filters that only offer what can be on the shelf** (sections instead of mismatched kinds, a highlighted pill, year/genre/shelf selects), **an undo in the toast** for removals plus confirmations before restoring or clearing the archive, and **hash routing** — reload, Back and pasted links now land on the screen you meant.

What followed was the rest of the list, without moving the room off the first screen:

- **Fewer, clearer places to go.** One Library with sections, Smart lists instead of a page that repeated the status filters, Favorites folded into a 5★ toggle, nine navigation items with names on every icon, labels instead of duplicate buckets, and a phone bar with a sheet for the rest.
- **Reading aids.** A yearly goal on Home with a finishing streak, a "Still in progress" row to pick up where you left off, `+10 pages` and `Mark finished` right on the cards and in the detail card, and a short status history on each object.
- **Edition fields.** ISBN (with a barcode shortcut where `BarcodeDetector` exists), publisher, language, format, where the copy lives, who borrowed it and what it cost. Typing an ISBN asks Open Library by barcode before it tries the title, and the publisher is filled from that record.
- **Data you can take with you.** JSON and CSV export of the archive, a separate CSV of every reading pass, a reminder when no copy has been made in thirty days, a top-level error boundary, and a banner when the browser refuses to save.
- **Comfort and reach.** Interface text at 11 px or more where it carries meaning, muted tones darkened to at least 4.5:1, a bottom phone bar and a filters drawer, keyboard shortcuts collected behind `?`, a skip link, arrow keys in the grid, and a system-theme default.
- **The room stays first, but the rituals don't shout.** The case, room and shelves tabs are what you see; the cup, light, paw prints and focus timer live behind an explicit **Atmosphere mode** toggle.
- **PWA.** A manifest, an icon and a small service worker cache the shell, self-hosted fonts and viewed covers so the archive opens offline; uncached covers still need the network. Interface language (English/Russian) and a 90–120% text scale are in Settings — object titles, notes and your labels are never translated.

## Delivery

The first screen is quick to arrive: three.js and the room live in a separate chunk that is fetched only when the room opens. Configuration is centralised in `src/config.ts`; every address and limit can be overridden with `VITE_*`. The entry bundle is **329.11 kB (104.56 kB gzip)**; the room chunks total **937.72 kB (245.61 kB gzip)** — `Room3D` 109.14 kB (30.03 kB gzip), `three` 743.41 kB (195.72 kB gzip) and `postprocessing` 85.17 kB (19.86 kB gzip) — and are cached afterwards. The room's data vocabulary lives in `src/room/config.ts`, so the shell — navigation, shelves, settings — never loads three.js. While the room chunk is in flight a shelf-shaped shimmer holds its place; if the chunk fails, an error boundary keeps the archive usable and offers a retry.

On phones the room keeps the cabinet centred, the search field stays a real input, the tag filters and the poster wall scroll horizontally instead of wrapping into walls of chips, and the room area uses `100dvh` so the bottom chips stay reachable. A browser without WebGL gets a readable fallback in the room area and the flat shelves on the Home page.

## Your own copy

Memento never downloads books, comics, films or music on its own. In the add/edit form, **Your copy** attaches local files or a direct link to an object: EPUB, PDF, TXT/Markdown, CBZ/ZIP image archives, images, audio and video. Local files stay in this browser's IndexedDB (`memento-media`), are never uploaded and are not included in JSON exports; a direct link is requested only when you open the object.

Open the card and press **Read**, **Watch**, **Listen** or **Open**. The lazy full-screen reader/player works on a phone:

- **EPUB and text** — table of contents, search with highlighted matches, bookmarks, remembered chapter/scroll position, reading time, text size, line height, serif/sans font, narrow/wide measure, justification, paper/sepia/dark themes and left-to-right/right-to-left direction. Markdown files render headings, lists, quotes, code and links safely.
- **Comics and images** — page grid, page slider, zoom, rotation, fit width/page/original, two-page spread, right-to-left manga mode, auto-advance slideshow, swipe and keyboard shortcuts.
- **Audio and video** — playlists with previous/next, auto-advance, shuffle, repeat off/all/one, playback speed, volume/mute, ±10-second seek, track filter, remembered playback position, Media Session lock-screen controls and a download link.
- **PDF** — the browser's viewer, download and open-in-new-tab actions.
- **Links and other files** — open the link or download the local file.
- **Everywhere** — fullscreen, a shortcuts panel (`?`), a progress bar and a source picker when an object has several files. Reader settings persist in `memento-reader`; positions and bookmarks persist in `memento-reading`.

CBR/RAR and DRM-protected files are not opened; convert them to CBZ or an unprotected file first.

## Other screens

- Home — the flat, illustrated version of the same shelves
- My Shelves — shelf switching, drag-to-rearrange, shelf/gallery modes, renaming or re-describing a shelf, and **Choose from your library** to fill an empty shelf without creating new objects
- Empty states — a first-run welcome (add the first object or restore the sample archive), a drop-zone on an empty shelf, and contextual messages when there are no shelves, no matching objects or no items in a category
- Two-way shelf navigation — **Find on the shelf** flies the room camera to a book, while **Show on My Shelves** takes you from a book back to its flat shelf, switches to the right tab and lights the book up for a few seconds. The detail card names the shelf the book sits on; if it has not been shelved yet, the button adds it to the first shelf instead.
- Collections — built from your own data (five stars, in progress, finished, waiting), and clicking one expands the actual list of objects
- Statistics — ratings, genres and kinds counted from the collection, no hardcoded numbers
- Timeline — every start and finish, grouped by year and month, with yearly totals and average speed
- Notes — every kept line in one place, searchable, filterable by kind, opening the object it came from
- Books & Manga, Movies & TV, Games, Music, Favorites, Settings
- Detail panel with rating, page-linked progress, readings, notes, add/edit/remove flows, search, status and label filters, eight ways to sort, and a full-screen reader/player for your own attached files
- **Export / import the whole archive** — a single JSON with objects, shelves and the room, plus a one-click restore of the sample collection
- Local persistence through `localStorage`

## Keyboard

- `⌘K` / `Ctrl K` (or `/`) — jump to search
- `⌘Z` / `Ctrl Z` — undo the last change to the room (dialogs and typing are left alone)
- `Esc` — close the item card or a form, leave the room panel or the welcome card, clear the search; focus goes back to the book that opened it
- `Tab` — stays inside an open card or form instead of wandering onto the page behind it

## Notes

This is a local-first app with a sample archive. The 2D views load cover artwork from public image sources (Open Library, Google Books, AniList, TVmaze, Wikipedia, CheapShark, iTunes, Wikimedia, Apple, TMDB, Unsplash and Cover Art Archive) and need an internet connection for uncached covers. Adding any kind can ask its free, keyless catalogs for metadata and a cover by title, in the browser and without a key. The 3D room uses only generated textures and works offline. If WebGL is unavailable, the room shows a fallback message and the flat Home shelves remain usable.

The data model is deliberately backend-friendly: `Item` and `Shelf` live in `src/types.ts` and can later move to an API layer.

## Screenshots

The repository keeps four Playwright visual baselines in `e2e/visual.spec.ts-snapshots/` (home light, library light, library dark and settings light). The older manual `shots/` gallery is not included in this checkout.

## Project layout

- `src/App.tsx` — screens, navigation and state; the add/edit form lives in `ItemSheet.tsx` and settings in `SettingsPage.tsx`
- `src/components/shelf.tsx` — the flat shelf, book spines, decor, cover and first-run card
- `src/data/collection.ts` — the sample archive and the kind list
- `src/data/shelves.ts` — the five starter shelves
- `src/data/extras.ts` — the tags, series runs and kept lines layered onto the sample archive
- `src/data/readings.ts` — the sample archive's passes through its books, films and records
- `src/Room3D.tsx` — the 3D room scene; loaded on its own chunk, with textures, decor, books, furniture and the case split into `src/room/`
- `src/room/` — `textures.ts`, `decor.tsx`, `ambient.tsx`, `books.tsx`, `furniture.tsx`, `case.tsx` and the pure `config.ts` vocabulary
- `src/components/ItemSheet.tsx` — the add/edit form: draft, validation, duplicate offer and barcode scan
- `src/components/SettingsPage.tsx` — the settings screen
- `src/hooks/` — archive persistence, library filters, card window and hotkeys
- `src/room/config.ts` — the room's pure vocabulary (presets, layouts, shelf plans, platform map) shared with the shell without pulling in three.js
- `src/components/RoomBoundary.tsx` — catches a failed room chunk and offers a retry
- `src/components/RoomPanel.tsx` — the customiser, split into four tabs with a fixed head and footer
- `src/components/RoomTour.tsx` — the three-step welcome that shows once and then lives behind the compass
- `src/components/RoomLoading.tsx` — the shelf-shaped skeleton shown while three.js arrives
- `src/components/NotesPanel.tsx` — the notes and quotes panel on an item card, with in-place editing
- `src/components/NotesBoard.tsx` — every kept line, with search and kind filters
- `src/components/Timeline.tsx` — starts and finishes by year and month
- `src/components/Readings.tsx` — the passes through an object, with their own dates
- `src/components/Progress.tsx` — the slider and the page number, kept in agreement
- `src/components/DetailFacts.tsx` — arrival, rating, last finish, speed, shelf and run
- `src/components/TagEditor.tsx` — tag chips, the tag field and suggestions from the rest of the library
- `src/components/CoverField.tsx` — the cover URL box, the lookup button and the row of candidates
- `src/components/DetailLookup.tsx` — the quiet autofill: the debounce, the note with undo, and the list of editions
- `src/components/SeriesLinks.tsx` — the run a copy belongs to, and the next unread volume
- `src/components/SeriesBoard.tsx` — every run with more than one volume, on the Smart lists page
- `src/components/ImportPanel.tsx` — the Goodreads / Letterboxd CSV preview and import
- `src/components/AppBoundary.tsx` — the top-level boundary: a crash says where the data still lives
- `src/components/Confirm.tsx` — one question before something cannot be taken back
- `src/components/SearchPage.tsx` — one search across objects, notes and quotes
- `src/components/Shortcuts.tsx` — the keys, gathered in one sheet
- `src/components/GoalCard.tsx` — the year's reading goal and its finishing streak
- `src/components/MobileNav.tsx` — the phone's bottom bar and the sheet for the rest
- `src/components/FocusPill.tsx` — the focus countdown, ticking on its own second
- `src/lib/dates.ts` — ISO days, readings, page progress, reading speed, the timeline and the status groups
- `src/lib/route.ts` — the hash address of every screen, with the query and kind
- `src/lib/storage.ts` — localStorage that falls back to memory and reports a refused write
- `src/lib/search.ts` — the one query over titles, creators, series, labels, genres and notes
- `src/lib/exportCsv.ts` — the way out: an object per row, and a row per reading pass
- `src/lib/goal.ts` — the year's goal and the passes that count toward it
- `src/lib/streak.ts` — consecutive days with a finished object
- `src/lib/backup.ts` — the thirty-day reminder and its snooze
- `src/lib/statusLog.ts` — the short history of where an object has been
- `src/lib/i18n.ts` — the interface language; your own words are never translated
- `src/lib/useMedia.ts` — a CSS breakpoint, read in React, for the phone bar
- `src/lib/covers.ts` — the cover lookup: the two search urls, the parsers and the one function the form calls
- `src/lib/details.ts` — the work lookup: the search, the genre and blurb cleaning, the ranking and the fill rules
- `src/lib/http.ts` — the one place that knows how to ask for json, with a timeout, and how to give up politely
- `src/lib/jsonCache.ts` — the small localStorage shelf both lookups share
- `src/lib/usePresence.ts` — keeps a closed surface mounted for the length of its fade-out
- `src/config.ts` — typed `VITE_*` configuration with defaults; see `.env.example` and `docs/configuration.md`
- `src/lib/` — focus trap, incremental list, notes, tags, series, the CSV importers, the undo stack, trash, saved views, auto backup, validation, the photo compositor, the WebGL probe, update bridge, the comfort decision and the small action sounds
- `src/components/` — About, onboarding, update banner, error boundaries, search, shortcuts, goal card, phone bar and the room surfaces
- `src/__tests__/` — sixty-five suites: data, room logic, layout, hooks, shelf, scene, render cost, library, import, dates, archive parts, app, boundary, ambience, the room shell, comfort, time, small sounds, the photo, the WebGL probe, the presence hook and the cache both lookups share
- `src/test/` — setup, IntersectionObserver mock and the canvas stand-in

## Performance and compatibility

Core Web Vitals and bundle budgets are enforced in CI — see [docs/performance.md](docs/performance.md). Supported browsers, minimum versions and graceful degradation are listed in [docs/browser-support.md](docs/browser-support.md).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md) first, then use the issue and pull-request templates in `.github/`. Run `npm run check` before opening a PR.

## License

Copyright (c) 2026 lwakis.

Memento's own code is licensed under the **PolyForm Noncommercial License 1.0.0** — free for personal, educational, research and other non-commercial use; commercial use is not permitted without a separate license. See [LICENSE](LICENSE). Bundled libraries and self-hosted fonts remain under their own licenses, listed in [THIRD-PARTY.md](THIRD-PARTY.md) and [public/licenses.txt](public/licenses.txt).
