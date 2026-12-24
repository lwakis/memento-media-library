# Owner registry

Every lifecycle process has a primary owner and a backup. The project is currently maintained by lwakis; both roles are held by lwakis until a second maintainer joins.

| Process | Primary owner | Backup owner | Where it is described |
| --- | --- | --- | --- |
| Backup reminder / export discipline | lwakis | lwakis | [user-guide.md](user-guide.md), [runbooks/data-loss.md](runbooks/data-loss.md) |
| Emergency snapshots and Recently removed | lwakis | lwakis | [data-model.md](data-model.md) |
| Release build, archive and checksum | lwakis | lwakis | [release-process.md](release-process.md) |
| Rollback | lwakis | lwakis | [runbooks/release-rollback.md](runbooks/release-rollback.md) |
| Deployment host and custom domain | lwakis | lwakis | [deployment.md](deployment.md) |
| TLS certificate | lwakis | lwakis | [runbooks/certificate-expiry.md](runbooks/certificate-expiry.md) |
| External API contacts and quota | lwakis | lwakis | [api.md](api.md) |
| Dependency and dev-advisory upgrades | lwakis | lwakis | [adr/0006-no-major-upgrades.md](adr/0006-no-major-upgrades.md), [KNOWN_ISSUES.md](../KNOWN_ISSUES.md) |
| CI health | lwakis | lwakis | [.github/workflows/ci.yml](../.github/workflows/ci.yml) |
| Product decisions and ADRs | lwakis | lwakis | [decision-log.md](decision-log.md) |
| Handover / offboarding | lwakis | lwakis | [CONTRIBUTING.md](../CONTRIBUTING.md) → Handover |

All processes currently name lwakis as primary and backup owner. Revisit this registry when a second maintainer joins or a public deployment with a paid domain exists.
