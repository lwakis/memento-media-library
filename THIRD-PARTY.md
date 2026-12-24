# Third-party notices

Memento's own source is Copyright (c) 2026 lwakis and licensed under the PolyForm Noncommercial License 1.0.0 (see [LICENSE](LICENSE)): free for non-commercial use, commercial use requires a separate license. The packages below are bundled into the application under their own licenses. Their licenses are included in `licenses.txt` in every release archive, and are also linked from **About → Third-party licenses**.

| Package | Version | License | Used for |
| --- | --- | --- | --- |
| `react`, `react-dom` | 18.x | MIT | Interface rendering |
| `three` | 0.1xx | MIT | The 3D room |
| `@react-three/fiber` | 8.x | MIT | React bindings for three.js |
| `@react-three/drei` | 9.x | MIT | Scene helpers and controls |
| `@react-three/postprocessing` | 2.x | MIT | Room lighting effects |
| `postprocessing` | 6.x | Zlib | Effect pipeline |
| `lucide-react` | 0.4xx | ISC | Icons |
| DM Sans (`public/fonts/dm-sans-*.woff2`) | 400–700 | SIL OFL 1.1 | Interface type |
| Playfair Display (`public/fonts/playfair-display-*.woff2`) | 400–700 | SIL OFL 1.1 | Display type |

Development-only packages (Vite, Vitest, TypeScript, Tailwind, Playwright and the testing libraries) are not part of the shipped bundle. Their licenses remain in the repository's lockfile. The two font families are self-hosted and redistributed under the SIL Open Font License 1.1; the full license text is included in `licenses.txt`.

Cover artwork is fetched from Open Library, Google Books, Wikimedia, Apple, TMDB, Unsplash and the Cover Art Archive. Memento does not redistribute those images; each remains under its source's terms. Titles, authors and ISBNs are sent only to Open Library and Google Books to find an edition.
