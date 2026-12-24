# 0010 — No RUM or APM telemetry

**Status:** Accepted  
**Date:** 2026-12-17

## Context

Section 11 of the audit measured Core Web Vitals in a lab (LCP 240 ms, CLS 0.00057, no long
tasks) and found no field telemetry. Adding a RUM vendor would send device and usage data off the
visitor's machine — a direct contradiction of "no account, no cloud, nothing is uploaded".

## Decision

Do not add third-party RUM/APM. Measure performance in CI instead:

- `e2e/performance.spec.ts` observes LCP, CLS and long tasks on a production build;
- `scripts/bundle-budget.mjs` enforces gzip budgets;
- an in-app **Diagnostics** panel exposes version, locale, network timing p50/p95 and the 429
  counter, which the user can copy and send voluntarily when reporting a problem.

## Consequences

- Real-world p75 is unknown; that is an accepted trade-off.
- Diagnostics never leaves the device unless the user copies it, and contains no library titles,
  notes or identifiers beyond a random request id.
