# Data model

All persistent state is in `localStorage`, written through `src/lib/storage.ts`. Keys are prefixed `memento-`; memory fallback is used when the store refuses a write.

## Keys

| Key | Type | Written by | Read by | Notes |
| --- | --- | --- | --- | --- |
| `memento-items` | `Item[]` | `App` | `App`, search, goal, export | The archive. Its version is checked on import; the shape is stamped in `memento-schema`. |
| `memento-shelves` | `Shelf[]` | `App` | `App`, room | `ids` must reference existing items. |
| `memento-room` | room config | `RoomPanel` | `Room3D` | Merged with defaults on load; legacy saves tolerated. |
| `memento-theme` | `'light' \| 'dark' \| ''` | `App` | `App` | Empty follows system preference. |
| `memento-font-scale` | `number` as string (90–120) | `App` | `App` | Text size. |
| `memento-language` | `'en' \| 'ru'` | `App` | `lib/i18n.ts` | Interface words only. |
| `memento-collapsed` | `'1' \| '0'` | `App` | `App` | Sidebar. |
| `memento-sort` | one of `SORTS` | `App` | `App` | Library order. |
| `memento-goal` | `Goal` JSON | `GoalCard` | `App`, goal | Year, books, pages, minutes, series, kinds. |
| `memento-last-export` | ISO date | `backup.ts` | `backup.ts` | 30-day reminder (configurable). |
| `memento-backup-snooze` | epoch ms | `backup.ts` | `backup.ts` | Dismissed until. |
| `memento-ambience` | sound id | `AmbiencePlayer` | `ambience.ts` | Optional soundscape. |
| `memento-ambience-volume` | `number` as string | `AmbiencePlayer` | `ambience.ts` | 0–1. |
| `memento-tour` | `'done'` | `App` | `App` | Room tour seen. |
| `memento-onboarding` | `'done'` | `Onboarding` | `App` | First-run guide seen. |
| `memento-trash` | trash entries JSON | `App` | `App` | Recently removed, with timestamps. |
| `memento-views` | saved views JSON | `App` | `App` | Named filter combinations. |
| `memento-snapshot` | `Snapshot` JSON | `autoBackup.ts` | `App` (restore) | Newest daily emergency copy: `at`, `items`, `shelves`, `room`. |
| `memento-snapshot.1`, `memento-snapshot.2` | `Snapshot` JSON | `autoBackup.ts` | `App` (restore) | Two older copies; three restore points in total. |
| `memento-schema` | `number` as JSON | `App` on import/export | `App`, `schema.ts` | Schema version stamp (currently 1); a missing value means legacy v0. |
| `memento-wishlist` | `Wish[]` JSON | `App` | `wishlist.ts` | Things you want to own, with optional price. |
| `memento-focus-log` | `FocusEntry[]` JSON | `App` | `focusLog.ts` | Reading sessions in minutes (capped at 300). |
| `memento-room-presets` | `RoomPreset[]` JSON | `App` | `roomPresets.ts` | Saved room looks (capped at 12). |
| `memento-a11y` | `A11y` JSON | `App` | `a11y.ts` | High-contrast and easy-reading switches. |
| `memento-search-history` | `string[]` JSON | `App` | `searchHistory.ts` | Recent searches (capped at 12). |
| `memento-reader` | `ReaderSettings` JSON | `MediaViewer` | `reader.ts` | Reader theme (`paper`/`sepia`/`dark`/`night`/`green`), text size (80–160), line height (1.4–2.2), font (`serif`/`sans`/`literary`/`mono`), width (`narrow`/`wide`), justification, direction (`ltr`/`rtl`), fit (`width`/`page`/`original`), two-page spread, standalone first page (`coverOffset`), vertical scroll (`vertical`), auto-advance seconds and per-series/per-item `overrides` keyed by `series:<lowercase name>` or `item:<id>`. |
| `memento-reading` | `ReadingStates` JSON | `MediaViewer` | `reader.ts` | Per item and source: chapter, scroll ratio, page, playback time, track id and bookmarks. Reading minutes live on each pass in `Item.reads[].minutes`. |

Cover and lookup responses are cached under `memento.covers.*`, `memento.works.*`, `memento.desc.*` and `memento.isbn.*` in `src/lib/jsonCache.ts`, with a seven-day TTL (`VITE_CACHE_TTL_DAYS`). All four prefixes are removed by Clear local data.

## Local media (IndexedDB)

Large files do not belong in `localStorage`. The visitor's own books, comics, films and music live in the IndexedDB database `memento-media` (object store `files`), keyed by attachment id. `src/lib/mediaStore.ts` owns the database, falls back to an in-memory map when IndexedDB is unavailable, and cleans up blobs whose attachment is no longer referenced by an item or a trash entry. Local blobs are never uploaded, never cached by the service worker and never included in JSON exports; exports carry only the `media` metadata (names, roles, sizes and direct URLs). Reading positions and bookmarks are small metadata entries in `memento-reading`, not blobs. **Clear local data** clears the whole store and the reading key.

## Core types

`Item` (`src/types.ts`): `id`, `title`, `kind`, `creator`, `year`, `cover`, `spine`, `status`, `rating`, `progress`, `detail`, `genre`, `date`, optional `pages`, `series`, `volume`, `tags`, `notes`, `isbn`, `publisher`, `language`, `format`, `location`, `loanedTo`, `price`, `genres`, `customFields`, `reads` (passes with `started`, `finished`, `pages`, `minutes`, `journal`), `statusLog`, `addedAt`, `media`.

`MediaAttachment`: `id`, `name`, `mime`, `size`, `role` (`epub`, `pdf`, `comic`, `text`, `image`, `audio`, `video`, `link`, `other`), `storage` (`local` or `url`), optional `url`, `addedAt`. Local attachments point at a blob in `memento-media`; URL attachments are requested only when the visitor opens them.

`Shelf`: `id`, `name`, `subtitle`, `ids`.

`Goal`: `year`, `books`, optional `pages`, `minutes`, `series`, `kinds`.

## Normalisation and resilience

- `normalizeItems()` fills missing fields and drops broken entries; `normalizeRoom()` merges saved configs with defaults so older shapes still load.
- `readJson()` returns the caller's fallback for missing, refused or malformed JSON; it never throws.
- `writeJson()` returns `false` when the store refuses a write; `App` then shows a banner.
- `clearLocal` removes every key in the table above, all three snapshots, all four cache prefixes and the `memento-*` Cache Storage entries. Export first.

## Versioning and migration

Stored values keep their original bare shape so old profiles and exported files stay readable. The version travels in the small `memento-schema` sidecar key (`src/lib/schema.ts`): a missing value means legacy v0, and a present value must not exceed `SCHEMA_VERSION = 1`. Exports carry both `version` (archive format) and `schemaVersion` (data shape).

`checkArchive()` rejects an archive from a newer Memento, accepts a bare array as legacy, and `migrate()` lifts v0 items/shelves to v1 before normalisation. Import into a non-empty library asks whether to replace or merge; merging keeps histories (`reads`, `statusLog`, `customFields`) from both sides and merges reading positions. JSON exports also carry `preferences` (theme, language, text size, ambience, goal, wishlist, saved views, room looks, accessibility, search history, reading sessions, reader settings and reading positions); replacing an archive replaces preferences too, and Undo restores the previous preferences. Older profiles are migrated on import, not rewritten in place.

Removing a compatibility branch still requires a normaliser that accepts the prior shape until the next version bump; see [retention.md](retention.md) and the open item in [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).
