# API documentation

Memento has no backend API of its own. It calls public, keyless services for metadata and images, and exposes a small internal storage API to its own modules. Every endpoint is configurable in `src/config.ts` via `VITE_*` variables (see `.env.example`).

## External services

| Service | Endpoint (default) | Used by | Timeout | Cache | Failure behaviour |
| --- | --- | --- | --- | --- | --- |
| Open Library search | `https://openlibrary.org/search.json` | `lib/covers.ts`, `lib/details.ts` | 9000 ms | 7 days | returns `null`; no candidates; the manual form keeps working |
| Open Library work | `https://openlibrary.org{key}.json` | `lib/details.ts` | 9000 ms | 7 days | autofill skipped silently |
| Open Library ISBN | `https://openlibrary.org/api/books?bibkeys=ISBN:…&format=json&jscmd=data` | `lib/details.ts` | 9000 ms | 7 days | title lookup tried instead |
| Open Library covers | `https://covers.openlibrary.org/b/id/{id}-L.jpg` | cover URLs, sample archive | image load | service worker | generated spine shown |
| Google Books | `https://www.googleapis.com/books/v1/volumes` | `lib/covers.ts`, `lib/providers.ts` | 9000 ms | 7 days | Open Library results only |
| AniList GraphQL | `https://graphql.anilist.co` | `lib/providers.ts` | 9000 ms | 7 days | no candidates; manual form keeps working |
| TVmaze | `https://api.tvmaze.com/search/shows` | `lib/providers.ts` | 9000 ms | 7 days | no candidates; Wikipedia still answers |
| Wikipedia API | `https://en.wikipedia.org/w/api.php` | `lib/providers.ts` | 9000 ms | 7 days | no candidates; manual form keeps working |
| CheapShark | `https://www.cheapshark.com/api/1.0/games` | `lib/providers.ts` | 9000 ms | 7 days | Wikipedia still answers |
| iTunes Search | `https://itunes.apple.com/search` | `lib/providers.ts` | 9000 ms | 7 days | Wikipedia still answers |
| TMDB images | `https://image.tmdb.org/t/p/w500/…` | sample archive | image load | service worker | generated spine shown |
| Unsplash images | `https://images.unsplash.com/…` | sample archive | image load | service worker | generated spine shown |
| Cover Art Archive | `https://coverartarchive.org/release-group/…` | sample archive | image load | service worker | generated spine shown |

All JSON requests go through `fetchJson()` in `src/lib/http.ts`, which aborts after `VITE_REQUEST_TIMEOUT` ms and resolves to `null` on a non-ok response, malformed body or network error. No API keys are required and no credentials are sent.

Media files are not in this table: Memento has no media catalog and never downloads books, comics, films or music on its own. A direct media URL the visitor attaches is requested by the browser only when they open that object in the reader or player; local files stay in IndexedDB.

### External service inventory

| Field | Value |
| --- | --- |
| Authentication | none — every service is public and keyless |
| Quota / rate limits | whatever the provider publishes; no contract in this repository |
| Owner | lwakis — see [owner-registry.md](owner-registry.md) |
| Review cadence | quarterly; next review recorded in [lifecycle-calendar.md](lifecycle-calendar.md) |
| Quota exhausted | print has Open Library + Google Books; manga/anime has AniList; TV has Wikipedia + TVmaze; games have Wikipedia + CheapShark; music has iTunes + Wikipedia; Open Library work data has no fallback |
| Terms change | repoint with `VITE_*` in `.env.local` and rebuild; no code change needed |

`fetchJsonDetailed()` reports HTTP 429 separately from other failures through `rateLimitEvents()` so a quota issue can be distinguished from an outage in diagnostics. It retries **once** only when the provider answers 429 with a `Retry-After` header (capped at 2 s); generic errors are not retried because the user has a "try again" button. Print covers query Open Library and Google Books in parallel; TV, games and music query their two providers in parallel and merge the answers; manga asks AniList first and tops up with print indexes when it returns fewer than three hits. Every call gets a local `requestId` for diagnostics; no custom header is sent cross-origin, so the providers' CORS preflight stays valid. `latencyStats()` keeps p50/p95 for the Settings → Diagnostics panel. Covers already viewed are served from the service worker cache with a 7-day stamp and a 200-entry cap.

## Internal storage API (`src/lib/storage.ts`)

| Function | Contract |
| --- | --- |
| `readRaw(key)` | Returns the stored string, the memory fallback, or `null`. Never throws. |
| `writeRaw(key, value)` | Writes to memory first, then to `localStorage`. Returns `false` on refusal. |
| `readJson<T>(key, fallback)` | Parses JSON; returns `fallback` for missing/broken values. |
| `writeJson(key, value)` | Serialises and calls `writeRaw`. Returns the same boolean. |
| `removeRaw(key)` | Deletes from memory and storage. |
| `storageHealthy()` | `false` after the last refused write. |
| `resetStorageState()` | Clears the memory map and the health flag; used by tests and by "clear local data". |

**Rule:** no other module may touch `localStorage` directly. The in-memory fallback is what keeps the app usable in private mode and the health flag is what drives the warning banner.

## Local media API (`src/lib/mediaStore.ts`)

| Function | Contract |
| --- | --- |
| `putMediaBlob(key, blob)` | Stores a local file in IndexedDB `memento-media`; falls back to memory when IndexedDB is unavailable. Returns `false` on refusal. |
| `getMediaBlob(key)` | Returns the stored `Blob` or `null`. |
| `deleteMediaBlob(key)` | Removes one blob from memory and IndexedDB. |
| `clearMediaBlobs()` | Removes every local media blob. |
| `listMediaKeys()` | Lists stored attachment ids. |
| `deleteMediaForItems(ids)` | Removes a batch of attachment ids. |
| `cleanupOrphanMedia(validIds)` | Deletes blobs whose attachment is no longer referenced by an item or trash entry. |

## Route API (`src/lib/route.ts`)

`hashFor(page, opts)` builds `#/{slug}?q=…&kind=…&status=…&tag=…&year=…&genre=…&shelf=…&stars=1&sort=…`. `parseHash(hash)` is its inverse; unknown slugs resolve to `The Room`. `titleFor(page, q)` sets the document title. These three functions are the only supported way to change a screen address.

Fixtures for the external responses live in `src/test/fixtures/api/` and are described in [test-data.md](test-data.md).
