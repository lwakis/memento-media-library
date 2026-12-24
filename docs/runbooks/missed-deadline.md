# Runbook: a critical date was missed

Same four steps for every deadline in [lifecycle-calendar.md](../lifecycle-calendar.md), whatever the cause.

1. **Scope it.** Write down which promise was missed (backup, TLS, dependency upgrade, artifact retention) and what still works. A static SPA keeps serving the last good `dist/`; almost nothing is instantly fatal.
2. **Notify the owner.** Use the [owner registry](../owner-registry.md). If the primary owner is unavailable, use the backup. Record the time in `docs/decision-log.md`.
3. **Apply the workaround below**, then verify with the same command used in the normal check.
4. **Close the loop.** Add a dated row to the decision log and update the calendar so the same date is not missed twice.

## Snapshot / backup

- The app writes one emergency copy per day and keeps three. If none was written, the visitor still has the file export.
- Ask the visitor for the newest `memento-archive.json`. Import it into a clean profile using **Load archive on this device**.
- Never "repair" a missing snapshot by writing to localStorage by hand.

## Dependency / dev advisory

- `npm audit --omit=dev` is the production gate and must stay at 0.
- Dev advisories are tracked in [KNOWN_ISSUES.md](../KNOWN_ISSUES.md) with owner and target `1.2.0`. A missed target is an ADR-0006 decision to revisit, not a reason to push a major upgrade into a feature release.
- Dependabot opens weekly PRs; if it stops, check [.github/dependabot.yml](../../.github/dependabot.yml) and the Actions tab.

## Domain / TLS

See [certificate-expiry.md](certificate-expiry.md).

## Artifact retention

CI keeps artifacts 90 days and releases 365 days. Past that, rebuild from the tag: the build is deterministic apart from the build stamp. Verify with `npm run docs:check` and the About page version before publishing.
