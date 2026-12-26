# Performance budget and measurement

## Budgets (enforced in CI)

| Metric | Budget | Where |
| --- | --- | --- |
| LCP | < 4000 ms in the CI guard (target 2500 ms) | `e2e/performance.spec.ts` |
| CLS | < 0.1 | `e2e/performance.spec.ts` |
| Long task | < 1000 ms on a hardware GPU; < 15000 ms when WebGL runs in software (CI) | `e2e/performance.spec.ts` |
| Shell JS | ≤ 170 KiB gzip | `scripts/bundle-budget.mjs` |
| three / postprocessing / room chunks | ≤ 320 KiB gzip each | `scripts/bundle-budget.mjs` |
| CSS | ≤ 30 KiB gzip | `scripts/bundle-budget.mjs` |

Run locally with `npm run budget` after `npm run build`.

## Observed values (2026-12-17 run; bundle sizes re-measured on the 2026-12-25 build)

| Measurement | Result |
| --- | --- |
| TTFB / DCL / load | 3 / 35 / 35 ms (localhost) |
| LCP | 200–240 ms, a text heading |
| CLS | 0.00057 |
| INP events > 50 ms | 0 |
| 400 kbit/s + 150 ms RTT | LCP 844 ms, load 1538 ms |
| Entry / room / CSS | 342 / 109 / 153 kB raw (109 / 30 / 30 kB gzip) |
| Lazy shell panels | RoomPanel 5.4 + 3.0 CSS, SettingsPage 5.8 + 0.5 CSS, ItemSheet 1.3 kB gzip |
| Media viewer | 52.5 kB raw / 15.1 kB gzip lazy chunk, loaded only when an object with an attached source is opened; the room player is part of the shell and loads audio on demand |
| Post-processing chunk | 19.9 kB gzip; requested only when the room is not lite |
| three chunk | 195.7 kB gzip; three.js core plus R3F/drei, whose namespace imports prevent further tree-shaking |
| Room chunk on `/#/library` | Not requested |

## Caching strategy

| Layer | Policy |
| --- | --- |
| Hashed `/assets/*` | `public, max-age=31536000, immutable` |
| `/sw.js` | `no-cache, no-store, must-revalidate` |
| HTML navigation | Service worker network-first, cached shell as fallback |
| Hashed assets | Service worker cache-first (immutable by name) |
| External covers | Stale-while-revalidate, 7-day stamp, 200-entry cap |
| Self-hosted fonts | Cached with the shell (cache-first) |
| Lookup JSON | `localStorage` with `VITE_CACHE_TTL_DAYS` (default 7) |
| Local media files | IndexedDB `memento-media`; never cached by the service worker |

`BUILD_ID` is injected into the service worker at build time; the worker deletes caches from
previous builds on activation and the app shows an **Update** banner when a new worker takes over.

## Requests to external services

Print covers query Open Library and Google Books **in parallel**; Open Library results keep
priority in the merged list. TV series query Wikipedia and TVmaze in parallel, games query
Wikipedia and CheapShark, and music albums query iTunes and Wikipedia; each pair is merged by
title. Manga asks AniList first and tops up with Open Library and Google Books
only when it returns fewer than three covers. A single retry happens only when the server answers
429 with `Retry-After` (capped at 2 s). Every call gets a local `requestId` for diagnostics; no
custom header is sent cross-origin. `latencyStats()` keeps p50/p95 in memory and the Settings →
Diagnostics panel can copy them. User-supplied media URLs are requested only when the visitor opens the reader or player; Memento never downloads media on its own.

## Weak devices and slow links

- `navigator.connection.saveData` or a 2G effective type switches covers to thumbnail URLs.
- `hardwareConcurrency ≤ 4` or `deviceMemory ≤ 4` disables postprocessing and soft shadows in
  the 3D room via the `lite` prop; the post-processing chunk is not requested at all on that
  path. A software WebGL renderer (SwiftShader, llvmpipe) gets the same lite path, drops to DPR 1,
  turns off shadows and antialiasing, bakes contact shadows once and keeps a shelf poster over the
  canvas until the first frame.
- `prefers-reduced-motion` is respected for all keyframe animations.
- Long lists render 36 items at a time through `useIncremental`; `useCardWindow` coalesces scroll
  and resize work into one animation frame and caches grid metrics until the layout changes.
- Search builds a lower-case index once per archive change; typing reuses it instead of
  re-normalising every object.
- Room controls, Settings and the add/edit form load as separate chunks on first use, together
  with their own CSS. The reader/player (`MediaViewer`) is its own lazy chunk; EPUB and CBZ
  parsing use the browser's `DecompressionStream` instead of a bundled archive library.
