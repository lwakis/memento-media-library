# Lifecycle calendar

One place to see **what has a date, who owns it and what happens when the date passes**. Static files do not expire on their own; the dates below are the promises the project makes to itself and to visitors.

Reviewed: 2026-12-24. Next review: quarterly, or after any release that changes a number in this table.

| Event | Date / interval | Owner | Backup owner | Action when missed |
| --- | --- | --- | --- | --- |
| Emergency snapshot refresh | every 1 day (`VITE_BACKUP_EVERY_DAYS` for reminders, `SNAPSHOT_DAYS` for snapshots) | App (automatic) | Visitor | See [missed-deadline.md](runbooks/missed-deadline.md) § Snapshot |
| Backup reminder | 30 days after last export (`VITE_BACKUP_EVERY_DAYS`) | Visitor | — | Export now; snoozing only postpones 7 days |
| Recently removed expiry | 30 days (`TRASH_TTL_DAYS`) | App (automatic) | Visitor | Restore from an older file export if needed |
| Cover / work cache TTL | 7 days (`VITE_CACHE_TTL_DAYS`) | App (automatic) | — | Clear caches in Settings → Clear local data; no user data is lost |
| CI artifact retention | 90 days (CI), 365 days (release) | lwakis | lwakis | Rebuild from the tagged commit; see [release-rollback.md](runbooks/release-rollback.md) |
| Dependency updates (Dependabot) | weekly, Monday | lwakis | lwakis | [missed-deadline.md](runbooks/missed-deadline.md) § Dependency |
| Dev-advisory review | resolved 2026-12-24 (Vite 7 / Vitest 5; `npm audit` clean) | lwakis | lwakis | Re-check after each major upgrade; see ADR-0006 |
| Domain renewal | see [deployment.md](deployment.md) → Deployment inventory | lwakis | lwakis | [certificate-expiry.md](runbooks/certificate-expiry.md) |
| TLS certificate renewal | see [deployment.md](deployment.md) → Deployment inventory | lwakis | lwakis | [certificate-expiry.md](runbooks/certificate-expiry.md) |
| External API terms review | quarterly | lwakis | lwakis | See [api.md](api.md) → External services |
| Lifecycle calendar review | quarterly | lwakis | lwakis | Update this table in the same PR |

Numbers in this document are mirrored from `src/config.ts`, `src/lib/{trash,autoBackup,backup}.ts` and the workflow files. When a number changes, change it here in the same commit.

## Related documents

- [Owner registry](owner-registry.md) — who owns each process.
- [Retention policy](retention.md) — how long each kind of data is kept.
- [Missed deadline runbook](runbooks/missed-deadline.md) — the generic response.
- [Deployment inventory](deployment.md) — domain and TLS dates.
