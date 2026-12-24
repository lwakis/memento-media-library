# Contributing to Memento

## Before you start

| Requirement | Value |
| --- | --- |
| Node.js | 20.19.0 or newer (22 LTS recommended) |
| npm | 10.x (`packageManager` pins 10.9.2) |
| Browser | Chromium/Firefox/Safari with ES2020 and WebGL for the 3D room |

There is no backend, no database and no secret key. Everything runs in the browser.

```bash
npm ci              # reproducible install from package-lock.json
npm run dev         # http://localhost:5173
npm run check       # build + coverage gates, run before every PR
```

The npm scripts are `dev`, `build`, `preview`, `test`, `test:watch`, `test:coverage`, `check`, `test:e2e`, `test:visual`, `release`, `docs:check`, `docs:html` and `budget`. Run `npm run check` before opening a pull request. CI runs the same command plus Playwright.

## Architecture in five minutes

Read [docs/architecture.md](docs/architecture.md) first. In short:

- `src/App.tsx` owns state and screens. Everything else is a component or a pure module.
- `src/lib/storage.ts` is the **only** place allowed to touch `localStorage`. See [docs/data-model.md](docs/data-model.md).
- `src/lib/http.ts` is the **only** place that performs `fetch`. API addresses live in `src/config.ts`.
- `src/Room3D.tsx` is a lazy chunk. The shell must never import `three`.
- Screens are registered in `src/lib/route.ts`. A new screen without a slug is unreachable by link.

## Making a change

### Adding a field to `Item`

1. `src/types.ts` — add the optional field with a short doc comment.
2. `src/App.tsx` — read it in the add/edit form, include it in `draft` and in `saveItem`.
3. `src/components/DetailFacts.tsx` — show it on the detail card.
4. `src/lib/exportCsv.ts` — include it in the library CSV.
5. `src/lib/importers.ts` — map it from Goodreads/Letterboxd if the source has it.
6. `src/lib/i18n.ts` — translate the label in both English and Russian.
7. `src/__tests__/data.test.ts` and `src/__tests__/audit-pass3-components.test.tsx` — cover the new value.

### Adding a screen

1. `src/lib/route.ts` — add the `[slug, 'Label']` pair to `TABLE`; update `titleFor` if needed.
2. `src/App.tsx` — add the render branch and `nav` entry; wire `openPage`.
3. `src/components/MobileNav.tsx` — add it to the bottom bar or the More sheet.
4. `src/lib/i18n.ts` — translate the label.
5. `src/__tests__/app.test.tsx` — check navigation, deep link and Back.
6. `docs/user-guide.md` — describe the screen for users.

### Adding a setting

1. `src/config.ts` — add a `VITE_*` key with a safe default; document it in `.env.example`.
2. `src/lib/storage.ts` — store the user's choice under a new `memento-*` key.
3. `src/App.tsx` — add the control in Settings; add the key to `clearLocal`.
4. `src/lib/i18n.ts` — translate the label and the helper text.
5. `docs/configuration.md` — document the key, default and validation range.

## Code conventions

- Plain TypeScript, no runtime validation library. Prefer narrowing over `as`.
- Components are functions; state stays in `App` unless it is purely local to a dialog.
- Every user-facing string passes through `t()`; titles, notes and tags never do.
- Comments explain **why**, not what. Keep them short.
- No new animation dependency: use CSS keyframes and `usePresence`.
- UI changes follow [docs/design-system.md](docs/design-system.md): tokens, `src/components/ui/` primitives, state matrix, 10px type floor and 24/44px targets. Brand assets are in [docs/brand.md](docs/brand.md).

## Pull request checklist

- [ ] `npm run check` is green (build + 55 suites + coverage thresholds).
- [ ] `npm run test:e2e` passes if the change affects navigation, data or the Settings flows.
- [ ] The README and the relevant `docs/` page are updated.
- [ ] A short line is added to `CHANGELOG.md` under **Unreleased**.
- [ ] If a decision was made, add an entry to `docs/decision-log.md` and, when architectural, an ADR.

## Release and rollback

See [docs/release-process.md](docs/release-process.md) and [docs/runbooks/release-rollback.md](docs/runbooks/release-rollback.md). Releases are cut with `npm run release`; the previous artifact is kept in CI.

## Handover and offboarding

When the product owner or a maintainer steps down, complete this checklist in the same PR that changes the owner registry:

- [ ] Name the new primary and backup owner for every row in [docs/owner-registry.md](docs/owner-registry.md).
- [ ] Hand over the static-host login, the domain registrar account and any release credentials; rotate shared secrets.
- [ ] Transfer the latest release archive, its SHA-256 checksum and access to previous artifacts for rollback.
- [ ] Point the new owner at the open ADRs, [KNOWN_ISSUES.md](KNOWN_ISSUES.md) and the undated target in [docs/lifecycle-calendar.md](docs/lifecycle-calendar.md).
- [ ] Add a dated entry to [docs/decision-log.md](docs/decision-log.md) naming both the outgoing and incoming owner.
- [ ] Verify `npm run check`, `npm run test:e2e` and `npm run docs:check` from a clean checkout with the new account.

The outgoing owner stays reachable as backup for one release cycle. The decision log and the ADRs are the durable record of who decided what.

## Community

- [Code of Conduct](CODE_OF_CONDUCT.md) — expected behaviour in issues, PRs and discussions.
- [Security policy](SECURITY.md) — report vulnerabilities privately, never in a public issue.
- Issue and pull-request templates live in `.github/`; use them so reports include the version, browser and steps.
- Maintainer: [@lwakis](https://github.com/lwakis).

## Questions

Architecture: [docs/architecture.md](docs/architecture.md). Data format: [docs/data-model.md](docs/data-model.md). External services: [docs/api.md](docs/api.md). Known limitations: [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
