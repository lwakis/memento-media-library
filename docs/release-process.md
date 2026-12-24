# Release process

A release is a static bundle plus a versioned archive. Nothing is pushed to a database.

## Seven steps

1. **Bump the version.** Update `version` in `package.json` (SemVer) and move `CHANGELOG.md` entries from **Unreleased** to a dated `- X.Y.Z` heading.
2. **Check.** Run `npm run check` (build + 53 suites + coverage gates) and `npm run test:e2e`. Both must be green; CI must show a green status on the commit.
3. **Tag.** Create an annotated tag `vX.Y.Z` with the changelog excerpt as its message.
4. **Build.** `VITE_APP_VERSION=X.Y.Z VITE_BUILD_DATE=$(date -u +%Y-%m-%dT%H:%M:%SZ) VITE_APP_MODE=production npm run build`. The service worker cache is stamped automatically.
5. **Archive.** `npm run release` produces `dist/memento-vX.Y.Z.zip` and `dist/memento-vX.Y.Z.zip.sha256`. It contains the production bundle plus README, docs and changelog — never `node_modules`, `coverage` or `.git`.
6. **Publish.** Upload `dist/` to the static host following [deployment.md](deployment.md). Attach the archive and checksum to the GitHub release.
7. **Announce.** Copy the changelog section into the release notes. Keep the previous artifact available for rollback.

## Version on screen

`BUILD.version` and `BUILD.date` come from `src/config.ts` (Vite `define` at build time). The About page shows `Memento X.Y.Z · <date> · <mode>`. If those values are missing or wrong, stop the release: a user must be able to tell which build they have.

## Release checklist

- [ ] `npm ci` from a clean checkout
- [ ] `npm run check` green, `npm run test:e2e` green
- [ ] `npm audit --omit=dev` reports 0
- [ ] Version and date in package.json, CHANGELOG and About agree
- [ ] Archive name and checksum present
- [ ] Previous artifact retained
- [ ] Rollback steps reviewed: [runbooks/release-rollback.md](runbooks/release-rollback.md)

## Emergency release

If a broken build is already live, do not invent a new version number under pressure. Roll back first (see the runbook), then prepare a patch release with the normal seven steps.
