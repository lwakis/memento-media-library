# Configuration

All tunable values live in `src/config.ts`. Vite exposes variables prefixed `VITE_` to the browser; everything else is ignored. Copy `.env.example` to `.env.local` to override. **Every value has a default**, so the app runs with no env file.

## Variables

| Variable | Default | Validation | Effect |
| --- | --- | --- | --- |
| `VITE_APP_VERSION` | `1.1.0` | non-empty | Version on the About page, cache stamp, archive name |
| `VITE_BUILD_DATE` | build time ISO | non-empty | Date on the About page, cache stamp |
| `VITE_APP_MODE` | `development` | free string | Environment label on About |
| `VITE_BASE` | `/` | path | Vite `base`, async chunk and manifest URLs |
| `VITE_OPENLIBRARY_SEARCH` | `https://openlibrary.org/search.json` | URL | Work/cover search endpoint |
| `VITE_OPENLIBRARY_WORK` | `https://openlibrary.org` | URL | Work detail prefix |
| `VITE_OPENLIBRARY_ISBN` | `https://openlibrary.org/api/books` | URL | ISBN lookup endpoint |
| `VITE_OPENLIBRARY_COVERS` | `https://covers.openlibrary.org` | URL | Cover image prefix |
| `VITE_GOOGLE_BOOKS` | `https://www.googleapis.com/books/v1/volumes` | URL | Google Books cover and metadata fallback |
| `VITE_ANILIST` | `https://graphql.anilist.co` | URL | Anime and manga metadata/cover search |
| `VITE_TVMAZE` | `https://api.tvmaze.com` | URL | TV series metadata/cover search |
| `VITE_ITUNES` | `https://itunes.apple.com` | URL | Music album metadata/cover search |
| `VITE_WIKIPEDIA` | `https://en.wikipedia.org/w/api.php` | URL | Film, series, game and album metadata/cover search |
| `VITE_CHEAPSHARK` | `https://www.cheapshark.com/api/1.0` | URL | Game cover search |
| `VITE_REQUEST_TIMEOUT` | `9000` | 500–60000 ms | `fetchJson` abort timeout |
| `VITE_CACHE_TTL_DAYS` | `7` | 1–365 days | Cover/work cache |
| `VITE_BACKUP_EVERY_DAYS` | `30` | 1–365 days | Backup reminder |
| `VITE_MAX_TAGS` | `12` | 1–100 | Tag cap per object |

`text()` and `number()` in `src/config.ts` silently fall back to defaults for empty strings, non-numbers and out-of-range numbers, so a typo in `.env.local` cannot break startup.

## What is *not* configuration

The 26 `memento-*` localStorage keys and four `memento.*` cache prefixes are **user state**, not configuration: they follow the visitor, not the deployment. They are documented in [data-model.md](data-model.md).

## Where to change a value

1. Add the key to `.env.example` with a documented default.
2. Read it in `src/config.ts` with `text()` or `number()`.
3. Replace the hard-coded literal in `src/lib/covers.ts`, `details.ts`, `http.ts`, `backup.ts` or `tags.ts` with the `API`/`LIMITS` value.
4. Add a row to this table and a test that the default is unchanged.

## Dependency policy

`package.json` pins `engines.node >=20.19.0` and `packageManager: npm@10.9.2`. Use `npm ci` in CI and on a clean machine. Dependabot proposes weekly updates; major bumps (React, three, Vite/Vitest) get their own pass and their own ADR. See [adr/0006-no-major-upgrades.md](adr/0006-no-major-upgrades.md).
