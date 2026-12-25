# Browser support matrix

Measured and declared after the section 11 audit (items 294–296).

| Browser | Minimum | Notes |
| --- | --- | --- |
| Chrome / Chromium | 111 | Full support including `BarcodeDetector` on Android |
| Edge | 111 | Chromium engine, same as Chrome |
| Firefox | 115 | No `BarcodeDetector` — enter ISBN manually |
| Safari (macOS) | 16.4 | WebGL may be disabled in low-power mode; flat shelves still work |
| iOS Safari | 16.4 | Install via Share → Add to Home Screen; PNG icons are provided |
| Android Chrome | 111 | Install prompt and camera scanning available |

Older browsers are not supported. There is no polyfill bundle; the app targets ES2020 and
modern CSS. `browserslist` in `package.json` expresses the same matrix.

## Test coverage

- Local default: `npm run test:e2e` — Chromium desktop. If a Chromium build already exists in the Playwright cache (`~/.cache/ms-playwright` on Linux), `playwright.config.ts` reuses the newest one instead of downloading another; set `CHROMIUM_PATH` to force a specific binary.
- CI: Chromium desktop **plus** WebKit (iPhone 13) and Firefox smoke via
  `PLAYWRIGHT_ALL_BROWSERS=1`. These projects are opt-in locally so contributors do not need
  three browser downloads by default.

## Graceful degradation

| Capability | Detection | Fallback |
| --- | --- | --- |
| WebGL | `src/lib/webgl.ts` | Text fallback; flat shelves remain usable |
| `BarcodeDetector` | `'BarcodeDetector' in window` | Manual ISBN entry |
| `IntersectionObserver` | `typeof` check | Show the whole list |
| `matchMedia` | try/catch | Light theme, no media queries in JS |
| External fonts/images | normal CSS/img load | System font / generated book spine |
| Service worker | secure context check | App still works online without offline cache |
| IndexedDB | `typeof indexedDB` check | Local media falls back to an in-memory map for the current session |
| `DecompressionStream` | `typeof DecompressionStream` check | Stored CBZ/EPUB entries still open; compressed archives show a plain error |
