# 0007 — Export instead of cloud sync

- Status: Accepted
- Date: 2026-12-17

## Context

The single most requested missing feature is sync between devices. Implementing it needs a backend, accounts, transport encryption, quota handling and a conflict-resolution strategy for objects edited on two devices.

## Options

1. Build a hosted sync service in this pass.
2. Use WebDAV/S3 with user-provided credentials.
3. Make export/import a first-class, documented flow and state the limitation honestly.

## Decision

Option 3 for 1.1.0. Settings has "Between devices" with one-click export and import; About says plainly that there is no account, cloud or sync. ADR-0001 explains the original storage choice.

## Consequences

- Positive: no new attack surface, no hosting cost, no misleading promise.
- Negative: users must move files manually and can lose data to a wiped profile.
- Mitigations: backup reminder, emergency snapshot, user guide, KNOWN_ISSUES. Revisit if a hosting and identity decision is made; that would be a new ADR superseding this one.
