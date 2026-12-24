# Retention policy

What is kept, for how long, and why. The rule is simple: **anything that can identify what a visitor searched for is either short-lived or explicitly cleared**.

| Data | Where | Retention | Removal |
| --- | --- | --- | --- |
| The archive (`memento-items`, `memento-shelves`, room) | localStorage | Until the visitor exports or clears it | Settings → Clear local data; export first |
| Emergency snapshots | `memento-snapshot`, `memento-snapshot.1..2` | 3 dated copies, one per day | `clearSnapshots()` inside Clear local data |
| Recently removed | `memento-trash` | 30 days or 10 entries, whichever comes first | TTL filter on read; Empty trash with confirmation and Undo |
| Lookup caches (covers, work, description, ISBN) | `memento.covers.*`, `memento.works.*`, `memento.desc.*`, `memento.isbn.*` | 7 days (`VITE_CACHE_TTL_DAYS`) | `clearAllCaches()` inside Clear local data; also pruned on read |
| Service worker caches | Cache Storage `memento-<BUILD_ID>` | Until the next build or Clear local data | `caches.delete()` on clear; old builds deleted on activate |
| Saved views, goal, theme, language, font scale | localStorage | Until changed or Clear local data | Settings → Clear local data |
| Release archives and checksums | CI artifacts / GitHub release | 90 days (CI), 365 days (release) | Host retention policy |
| Audit reports | `docs/audits/` | Indefinite — deliberate decision record | Only by an ADR that supersedes them |

## Why legacy compatibility code stays

`normalizeItems()`, `normalizeRoom()`, the `KIND_ALIASES` route shims and the test-only exports in `src/lib/` are code, not data. They are kept until the next schema migration removes their reason to exist; see [data-model.md](data-model.md) and the P2 findings 586/592/603 of the lifecycle audit. New code must not add another compatibility branch without a date for removing it.
