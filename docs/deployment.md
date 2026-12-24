# Deployment

Memento is a static SPA. Any host that serves files over HTTPS is enough; there is no server-side rendering and no API proxy.

## Deployment inventory

Fill this table for every public deployment. The repository ships a Netlify configuration but no custom domain, so the first row is intentionally blank — a real deployment must name its owner and dates.

| Field | Value |
| --- | --- |
| Host / provider | `netlify.toml` included; provider chosen at deploy time |
| Public domain | *not configured — no public deployment yet* |
| Registrar | *not configured — no public deployment yet* |
| Domain renewal date | *not applicable until a domain is registered* |
| TLS provider | host-managed (Let's Encrypt on Netlify) |
| Certificate renewal check | monthly, `openssl s_client` — see [runbooks/certificate-expiry.md](runbooks/certificate-expiry.md) |
| Deployment owner | lwakis — see [owner-registry.md](owner-registry.md) |
| Backup owner | lwakis |

A blank owner or date is an open item, not a passed check. Certificate and domain dates also appear in the [lifecycle calendar](lifecycle-calendar.md).

## Host configuration

A `netlify.toml` is included at the repository root. For other hosts, reproduce these three rules:

1. **SPA fallback.** All paths are rewritten to `/index.html`. Navigation uses hashes, so the rewrite is a safety net for deep links and doc paths rather than a requirement.
2. **Service worker headers.** `/sw.js` is served with `Cache-Control: no-cache` so a new worker can be discovered. Cached asset files may use long-lived immutable headers because their names contain hashes.
3. **Base path.** Set `VITE_BASE=/memento/` when serving from a subdirectory. Vite rewrites `index.html` asset, font, manifest and icon URLs with the base, the manifest uses relative URLs, and the worker derives its scope from its registration, so no code change is needed.

## Build

```bash
npm ci
VITE_APP_MODE=production VITE_BUILD_DATE=$(date -u +%Y-%m-%dT%H:%M:%SZ) npm run build
```

The result is `dist/` (about 2.1 MB, of which about 0.9 MB is the lazy room chunks). `vite.config.ts` stamps `dist/sw.js` with the build version and date; verify with `head -5 dist/sw.js` that `BUILD_ID` is no longer a placeholder.

## Verify a deployment

- Open `/` and `/#/about`; the About page must show the expected version, date and `production`.
- Open `/#/search?q=dune` directly; the search page must show the query.
- In DevTools → Application → Service Workers, a worker must be registered (HTTPS or localhost only).
- Go offline and reload; the shell must open with a fallback spine for uncached covers.
- Confirm no console errors.

## Cache and updates

The worker keeps two versioned caches (`memento-<BUILD_ID>` and `memento-covers-<BUILD_ID>`) plus a small meta cache for opaque cover timestamps, and deletes older ones on activate. A new worker waits for the visitor to click **Reload** on the update banner; clicking Reload sends `SKIP_WAITING` and reloads on `controllerchange` (see `src/components/UpdateBanner.tsx` and `src/lib/updates.ts`). Covers and fonts are cached opportunistically; the shell is precached.

## Rollback

Keep the previous `dist/` artifact. To roll back, replace the served files with the previous artifact and invalidate the host cache. The previous service worker will notice the older `BUILD_ID`, clear the newer caches and show the update banner. Full steps: [runbooks/release-rollback.md](runbooks/release-rollback.md).

## Subdirectory example

```bash
VITE_BASE=/memento/ npm run build
# copy dist/* to /memento/ on the host
# verify /memento/manifest.webmanifest and /memento/sw.js return 200
```
