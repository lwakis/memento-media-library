# 0009 — Client-side rendering only

**Status:** Accepted  
**Date:** 2026-12-17

## Context

Memento has no server and no user accounts ([0001](0001-local-storage-only.md)). All data lives
in the visitor's browser, and every route is a hash path. SSR would require a server, a data
serialisation boundary and a hydration step for data the server cannot see.

## Decision

Render on the client only with `ReactDOM.createRoot`. Keep a small, static set of metadata in
`index.html` (title, description, Open Graph and Twitter cards, theme colour, manifest) so shared
links have a useful preview. Do not add an SSR framework.

## Consequences

- No hydration mismatch is possible; there is no server to disagree with.
- Search engines see only the static metadata — acceptable for a local, private tool.
- The first paint depends on downloading the shell chunk (~100 KiB gzip), which is budgeted in CI.
