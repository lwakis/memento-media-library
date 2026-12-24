# Environments

There are four environments. All of them run the same source; they differ in data, URL and which features are active.

| Environment | Command / URL | Data | Service worker | Purpose |
| --- | --- | --- | --- | --- |
| Local dev | `npm run dev` → http://localhost:5173 | sample archive, live edits in localStorage | Off by default (Vite dev) | Daily development |
| Unit tests | `npm test` / `npm run test:coverage` | in-memory store, fixtures, `localStorage.clear()` after each test | Not registered | Fast correctness and coverage gates |
| E2E | `npm run test:e2e` → Playwright + `vite preview` | seeded localStorage per spec | On at http://localhost (safe context) | Real browser scenarios |
| Preview / production | `npm run preview` or the static host | whatever the visitor has in their profile | On over HTTPS or localhost | What users see |

`VITE_APP_MODE` (`development`, `staging`, `production`) and `VITE_BUILD_DATE` are injected at build time via `define` in `vite.config.ts` and shown on the About page, so a screenshot can identify the environment.

## Service worker rule

`secureContext()` in `src/config.ts` treats `https:` and localhost hosts (`localhost`, `127.0.0.1`, `*.localhost`) as safe. A remote HTTP deployment will not register the worker; this is documented in [KNOWN_ISSUES.md](../KNOWN_ISSUES.md) and will not be worked around, because browsers require a secure context.

## Promotion path

`local dev → CI (unit + E2E) → artifact → staging (optional) → production`. There is no database to migrate: a promotion replaces static files only. See [release-process.md](release-process.md) for the exact steps and [deployment.md](deployment.md) for host configuration.

## Configuration

Every override is a `VITE_*` variable; defaults are in `src/config.ts` and `.env.example`. Nothing is read from `process.env` in the browser. See [configuration.md](configuration.md).
