# Known issues and limitations

This page lists what Memento deliberately does not do yet, what depends on the browser, and how to work around it. Reviewed: 2026-12-24.

| Symptom | Cause | Workaround | Status |
| --- | --- | --- | --- |
| Changes disappear when another device is opened | There is no account, server or cloud sync. All 27 `memento-*` keys, the `memento-media` IndexedDB store and four cache prefixes live in one browser profile. | Export JSON in **Settings → Between devices**, copy the file to the other device, import it there. Local media files must be attached again on the new device. | By design — see ADR-0007. Cloud sync is not scheduled. |
| Covers are blank offline | Cover artwork comes from Open Library, Google Books, AniList, TVmaze, Wikipedia, CheapShark, iTunes, Wikimedia, Apple, TMDB, Unsplash and Cover Art Archive. | Covers already viewed are cached by the service worker; otherwise pick a local URL in the cover field. The generated spine is always available. | Expected. |
| No "Scan barcode" button | The scanner uses `BarcodeDetector`, which is not implemented in all browsers (notably some Firefox and Safari builds). | Type or paste the ISBN into the field. The app looks it up through Open Library by barcode first. | Browser-dependent. |
| Offline cache does not register on a remote HTTP host | Service workers require a secure context. The app treats `https:` and localhost as safe. | Serve over HTTPS, or use localhost for development. | Expected — see [docs/environments.md](docs/environments.md). |
| An old version is still shown after a deploy | A previously installed service worker can keep the old shell. | A "new version is ready" banner appears; click **Reload**. If it does not, hard-reload once. | Fixed in 1.1.0 with build-stamped caches. |
| `npm audit` reports advisories | The dev toolchain (Vitest 2 / Vite 6 chain) had 10 advisories: 6 moderate, 4 critical. Production dependencies have 0. | Keep `npm audit --omit=dev` as the production gate; upgrade major versions in a dedicated pass. | Resolved in the refactor pass — toolchain moved to Vite 7 / Vitest 5 and `npm audit` reports no vulnerabilities. |
| A 3D visual regression may pass CI | Headless tests render the scene graph with `@react-three/test-renderer`; a real `<Canvas>` cannot be mounted in jsdom. | Playwright smoke tests check that the room loads and the console stays clean; visual review is still manual. | Partial coverage. |
| Reading goal ignores films and games | Goals count only reading kinds (`Book`, `Manga`, `Comic`) by default. | Choose the kinds in the goal card; add page, minute or series targets. | By design. |
| Very old saved rooms may lose new options | Stored room configs are merged with defaults on load. Archive imports carry a schema version and are migrated by `src/lib/schema.ts`. | Export JSON, import again on the newer build. | Open for room-only configs — see [docs/data-model.md](docs/data-model.md). |
| Russian is not complete for visitor content | The interface is translated, but book titles, notes, tags and shelf names stay exactly as you typed them — including sample data. | Rename the sample shelves and objects if you want them in Russian. | By design — see [docs/voice.md](docs/voice.md). |
| Removed objects disappear after 30 days | Recently removed keeps deletions for 30 days, then they are pruned. | Export JSON regularly, or restore within 30 days. | By design. |
| Clearing the browser profile loses everything | localStorage and IndexedDB are profile-scoped and can be wiped by browser cleanup tools. | Keep a dated JSON export. The emergency snapshot only survives a reset inside the app, not a profile wipe. | By design. |
| Attached media files are missing after importing a JSON archive | JSON exports carry media names and links, not local blobs; the files live in the source browser's IndexedDB. | Attach the files again on the new device, or use a direct link. | By design — local files are never uploaded. |
| A CBR/RAR comic or a DRM-protected EPUB/PDF does not open | The built-in reader understands CBZ/ZIP images and unprotected EPUB/PDF; RAR and DRM are not supported. | Convert the archive to CBZ or use an unprotected file. | By design. |
| A direct media link does not play or open | The host may block cross-origin requests, require a login, or serve a page rather than a direct file. | Use a direct file URL that the browser can open, or attach the file locally. | Browser/host-dependent. |
| A large film or album will not attach | Browser storage quota is finite and differs by device. | Check **Settings → Diagnostics** for storage usage; attach a smaller file or a direct link. | Browser-dependent. |

## Reporting a new issue

Include the browser and version, the screen (`#/...` address), the exact steps, and the relevant `memento-*` key from DevTools → Application → Local Storage. Do not paste a full archive export into a public issue: it contains your notes.

See [docs/runbooks/data-loss.md](docs/runbooks/data-loss.md) for recovery steps.
