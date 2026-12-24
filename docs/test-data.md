# Test data

Tests must be deterministic and independent of execution order. CI runs Vitest with `sequence.shuffle` enabled.

## Sample archive

`src/data/collection.ts` (163 objects), `extras.ts` and `readings.ts` provide the demo archive shown on a fresh install. `data.test.ts` checks unique ids, valid kinds, ratings in range and shelf references. This data belongs to the product, not to tests; do not edit it to make a test pass.

## Fixtures

`src/test/fixtures/` holds small, typed JSON sets used by both unit and E2E tests:

| File | Purpose |
| --- | --- |
| `items.minimal.json` | objects with only required fields |
| `items.full.json` | objects with ISBN, publisher, journal, status log and custom fields |
| `shelves.json` | shelves referencing ids from the item sets |
| `api/openlibrary.json` | search response with two works |
| `api/openlibrary-isbn.json` | keyed ISBN response |
| `api/google-books.json` | volumes response with one thumbnail |
| `corrupt-storage.json` | malformed JSON for resilience tests |

`src/test/factories.ts` exposes `makeItem()`, `makeShelf()` and `seedStorage()`. Use them instead of inline object literals so a change to `Item` is caught by the compiler in one place.

## Isolation

`src/test/setup.ts` clears `localStorage`, resets the IntersectionObserver mock, restores all mocks, removes `data-theme` and resets `history` after each test. Tests that change language or text scale must restore them; a leaked Russian locale makes later tests fail with "Unable to find button".

E2E specs seed storage explicitly with `seedStorage()` in a `beforeEach` and never reuse a browser profile between specs.

## Coverage of awkward states

Unit tests cover: refused storage writes, malformed JSON, hanging and dead network requests, no WebGL, no 2D canvas, unsupported `BarcodeDetector`, and the service worker gate. E2E specs add: the Russian interface on five screens, corrupt storage on first load, offline first run and import into an empty archive. See [api.md](api.md) for the external contracts these fixtures imitate.
