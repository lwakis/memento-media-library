# 0003 — Lazy-loaded 3D room chunk

- Status: Accepted
- Date: 2026-12-08

## Context

three.js and the post-processing stack account for about 1 MB of JavaScript. Most tasks (library, notes, settings) never need it, yet the first paint waited for it.

## Options

1. Ship everything in one bundle.
2. Dynamically import `Room3D` and show a skeleton while it loads.
3. Replace the 3D room with static images.

## Decision

Option 2. `App.tsx` lazy-loads `Room3D`; `RoomBoundary` catches a failed chunk and `RoomLoading` holds its place. `src/room/config.ts` keeps the room vocabulary importable by the shell without three.js.

## Consequences

- Positive: the entry bundle is about 492 KB (152 KB gzip); the flat archive opens without downloading WebGL code.
- Negative: the first room visit has a short skeleton phase; the room chunk still exceeds 600 kB and now emits a deliberate build warning.
- Mitigations: prefetch is intentionally not used — it would undo the saving. The warning is documented in README.
