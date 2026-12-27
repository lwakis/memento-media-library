# Privacy in one page

Memento is a local static web app. There is no account, no server-side database, no analytics and no sync. Anything you type into an object, note, quote or tag stays in the browser profile you typed it in.

## What leaves the browser

| What | Where | Why |
| --- | --- | --- |
| Cover image requests | Open Library, Google Books, AniList, TVmaze, Wikipedia, CheapShark, iTunes, Wikimedia, Apple, TMDB, Unsplash, Cover Art Archive | To find artwork for a title or ISBN |
| Title, author or ISBN you submit | Open Library, Google Books, AniList, TVmaze, Wikipedia, CheapShark, iTunes | To find the edition and its details |
| Nothing else | — | Notes, quotes, tags, shelves, room settings and exports are never uploaded |

Network lookups happen only when you ask for a cover or run a lookup. Offline, the app uses cached artwork or a generated spine. A barcode scan uses the browser's own `BarcodeDetector`; no image is sent anywhere.

## What stays in the browser

The archive uses `memento-*` keys in `localStorage`: items, shelves, room, settings, language, text scale, reader settings (including per-series overrides), reading positions and bookmarks, reading sessions, saved views, wishlist, room looks, trash, snapshots, cache entries and first-run flags. The complete list is in [data-model.md](data-model.md). The service worker caches the application shell and covers already viewed in Cache Storage.

Your own books, comics, films and music are different: local files are stored as blobs in this browser's IndexedDB database `memento-media`, never uploaded and never cached by the service worker. JSON exports carry their names and direct links, not the files. A direct link you attach is requested only when you open that object; Memento never downloads media on its own.

## How to remove it

- **Settings → Starting over → Clear local data** removes items, shelves, room, settings, language, reader settings, reading positions and bookmarks, reading sessions, saved views, wishlist, room looks, trash, snapshots, cache entries, schema stamp and every local media file in IndexedDB. It offers an export inside the confirmation and keeps three restore snapshots until you confirm.
- **Clear Recently removed** empties the 30-day tray; Undo is offered for 12 seconds.
- To remove the cached application shell, unregister the service worker in your browser's developer tools and clear site data.

A browser-wide "clear site data" removes everything, including the snapshots. Keep a JSON export if you want to keep the archive.

## Children and tracking

Memento has no sign-up flow, no advertising, no cookies and no tracking pixels. It does not collect personal data on its own servers because it has no servers.

## Licenses

The application code is licensed under the PolyForm Noncommercial License 1.0.0 (free for non-commercial use; commercial use requires a separate license). Bundled libraries and their licenses are listed in [licenses.txt](../public/licenses.txt) and in [THIRD-PARTY.md](../THIRD-PARTY.md).
