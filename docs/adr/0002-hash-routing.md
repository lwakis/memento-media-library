# 0002 — Hash routing instead of a router dependency

- Status: Accepted
- Date: 2026-12-04

## Context

Eleven screens needed shareable addresses that survive reload and Back. Adding a router package was possible but would need a server rewrite configuration for history-mode URLs.

## Options

1. Hash routes (`#/library?kind=Books`) with a hand-written table.
2. `react-router` with BrowserRouter and host rewrite rules.
3. No routing at all.

## Decision

Option 1. `src/lib/route.ts` owns `hashFor`, `parseHash` and `titleFor`; screens are registered in one table.

## Consequences

- Positive: no dependency, no server rewrite, deep links work on any static host, the whole filter view fits in a URL.
- Negative: URLs are less pretty; the mapping must be kept in sync manually.
- Mitigations: tests in `audit-modules.test.ts` and E2E deep-link checks. Adding a screen requires a route-table entry (see CONTRIBUTING).
