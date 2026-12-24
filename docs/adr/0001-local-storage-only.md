# 0001 — localStorage as the only store

- Status: Accepted
- Date: 2026-12-02

## Context

The prototype has no accounts and no server. The archive is one person's private collection; the first release had to be installable by opening a URL, without hosting or credentials.

## Options

1. Browser storage only, with JSON export/import.
2. A small backend with accounts and a database.
3. A hosted BaaS with anonymous sessions.

## Decision

Option 1. Every `memento-*` key lives in the visitor's browser profile; `src/lib/storage.ts` is the only writer and provides a memory fallback.

## Consequences

- Positive: zero hosting cost, no privacy exposure, works offline, instant startup.
- Negative: no sync, data tied to a browser profile, vulnerable to browser cleanup.
- Mitigations: JSON export, CSV export, daily emergency snapshot, Recently removed tray, About page disclosure. See ADR-0007.
