# 0008 — Room chunk budget and vendor splitting

**Status:** Accepted  
**Date:** 2026-12-17  
**Related:** [0003 — Lazy-loaded 3D room chunk](0003-lazy-room-chunk.md)

## Context

The audit of items 265–299 measured the production bundle: the room chunk was 1,037.97 kB raw
(276.64 kB gzip), above the project's own `chunkSizeWarningLimit: 600`. Every build printed a
warning that nobody could act on, and the entry bundle carried React, three.js and the room at
once for visitors who never open the room.

## Decision

1. Split stable vendor code with `manualChunks`: `three`, `postprocessing`, `react`.
2. Keep the room and the secondary screens lazy-loaded; they have their own chunks.
3. Enforce a **gzip** budget in `scripts/bundle-budget.mjs` and in CI:
   - shell entry ≤ 170 KiB gzip;
   - each of `three`, `postprocessing`, `Room3D` ≤ 320 KiB gzip;
   - CSS ≤ 30 KiB gzip.
4. Raise `chunkSizeWarningLimit` to 800 because three.js is a single vendor module that cannot
   be split further without forking it. The gzip budget, not the raw warning, is the contract.

## Consequences

- The room still costs roughly 250 KiB gzip in total, but it is requested only on the room route
  and cached independently of the shell.
- The build is warning-free; a payload regression fails CI through `npm run budget`.
- Weak devices (`hardwareConcurrency ≤ 4` or `deviceMemory ≤ 4`) skip postprocessing and soft
  shadows via the `lite` prop, so the expensive part is paid only where it can be afforded. A
  software WebGL renderer gets the same lite path, drops to DPR 1, turns off shadows and
  antialiasing, and never requests the postprocessing chunk.
- Lazy screens carry their own CSS chunks, so the shell stylesheet stays under its budget.
