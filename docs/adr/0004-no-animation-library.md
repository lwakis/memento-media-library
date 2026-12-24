# 0004 — CSS motion instead of framer-motion

- Status: Accepted
- Date: 2026-12-05

## Context

The app used `framer-motion` for a handful of fades and slides, adding roughly 114 KB to the entry bundle.

## Options

1. Keep the library and tree-shake.
2. Replace with CSS keyframes plus a small hook that keeps a closing surface mounted.
3. Remove all exit animations.

## Decision

Option 2. `@keyframes` in `styles.css` handle motion; `src/lib/usePresence.ts` holds a closing surface for 180 ms and marks it `aria-hidden`.

## Consequences

- Positive: smaller bundle, fewer re-renders, exit animations retained.
- Negative: complex sequenced motion would need manual CSS.
- Mitigations: `presence.test.tsx` and `render-cost.test.tsx` lock the behaviour down.
