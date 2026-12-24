# 0006 — No major framework upgrades in the feature pass

- Status: Accepted
- Date: 2026-12-17

## Context

The dev toolchain has 10 advisories (4 critical) under Vitest 2 / Vite 6. React 19, three 0.187 and Vitest 5 were available. The same pass was already changing state flow, routing and storage.

## Options

1. Upgrade all majors together with the feature work.
2. Keep majors pinned, finish the feature work, then upgrade in a dedicated pass.
3. Ignore advisories.

## Decision

Option 2. Production dependencies stay on React 18 / three 0.169; dev majors move in their own release with their own CI run. Advisories are documented in KNOWN_ISSUES with an owner and target version.

## Consequences

- Positive: a regression can be attributed to one change set.
- Negative: 4 critical dev advisories remain until the patch release.
- Mitigations: `npm audit --omit=dev` is the production gate and reports zero; Dependabot proposes updates separately.

## Update (2026-12-24)

Vite 7 and Vitest 5 landed in the refactor pass; `npm audit` now reports 0 vulnerabilities. React 18 and three 0.169 remain pinned for a separate pass.
