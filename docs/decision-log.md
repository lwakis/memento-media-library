# Decision log

A chronological record of choices made during the three improvement passes. Architectural choices also have an ADR in [adr/](adr/).

| Date | Decision | Why | Follow-up |
| --- | --- | --- | --- |
| 2026-12-01 | Keep the 3D room on the first screen | The room is the demo hook and the destination users remember; hiding it would remove the product's identity. | Rituals later moved behind Atmosphere mode. ADR-0005 |
| 2026-12-01 | Procedural textures, no external 3D assets | Keeps the room offline-capable and the archive small. | — |
| 2026-12-02 | `localStorage` instead of a backend | The prototype has no accounts; a backend would add auth, hosting and privacy work before the core experience was right. | Export/import between devices; ADR-0001, ADR-0007 |
| 2026-12-02 | CSV import from Goodreads and Letterboxd | Users already have lists there; mapping both covers the common migration path. | Mirrored by CSV export in 1.1.0 |
| 2026-12-04 | Hash routing, no router dependency | Enough for eleven screens; survives reload and Back and needs no server rewrite. | ADR-0002 |
| 2026-12-05 | Remove `framer-motion`, use CSS keyframes | 114 KB of entry bundle for a handful of fades. | `usePresence` keeps exit animations; ADR-0004 |
| 2026-12-05 | Memoise `Room3D`, own tick in `FocusPill` | Keystrokes and the clock were rebuilding the scene four times a second. | `render-cost.test.tsx` guards it |
| 2026-12-08 | Lazy-load the room chunk | The flat archive can open without downloading three.js. | ADR-0003 |
| 2026-12-10 | Global search page with address-based query | Search used to be local to a screen and lost on reload. | `#/search?q=…` |
| 2026-12-10 | Undo + confirmations instead of silent deletion | Removing an object was irreversible. | Tray and snapshot added in 1.1.0 |
| 2026-12-11 | Merge Favorites into a 5★ toggle | A separate Favorites screen duplicated a filter and was missing from the route table. | Removed from the phone "More" sheet too |
| 2026-12-12 | Rename Collections to Smart lists | Collections implied manual curation; the page was generated from statuses. | — |
| 2026-12-13 | Count manga and comics in goals | Manga readers tracked volumes but saw no progress. | Page/minute/series targets followed |
| 2026-12-14 | Russian is a real translation, user content is not | 995 interface strings translated, with plural forms; titles, notes and tags remain as typed. | About page translated in 1.1.0 |
| 2026-12-15 | Batch ISBN with checksum validation | A pasted list must not create garbage placeholders. | `validate.ts`, `parseIsbnList` |
| 2026-12-16 | Snapshot + 12-second Undo + export as the recovery stack | Three failure sizes need three different answers. | Restore button with confirmation in 1.1.0 |
| 2026-12-16 | Keep the full view in the hash address | A link should reproduce exactly what the sender saw. | Filters, sort and query in `route.ts` |
| 2026-12-17 | Export instead of cloud sync; state it honestly | Sync needs a backend, accounts and conflict resolution; the About page says so explicitly. | ADR-0007, KNOWN_ISSUES |
| 2026-12-17 | No major upgrades in this pass | React 19 / three 0.187 / Vitest 5 would mix a framework change with feature fixes. | ADR-0006; dev advisories tracked |
| 2026-12-17 | Add CI, E2E and a documented release process | 622 unit tests cannot catch a broken production bundle or a lost artifact. | `.github/workflows/`, `e2e/` |
| 2026-12-17 | First-run guide and build-stamped service worker | Users missed backup; cached shells went stale after deploy. | `Onboarding.tsx`, `UpdateBanner.tsx` |
| 2026-12-24 | PolyForm Noncommercial 1.0.0 instead of MIT | Free for personal, educational and research use; commercial use needs a separate license. | `LICENSE`, `THIRD-PARTY.md` |

Entries with no ADR are small enough to reverse without an architecture change. Add a row here whenever a reviewer asks "why did we do it this way?".
