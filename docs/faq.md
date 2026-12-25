# Questions people ask

## Where is my data?

In this browser, in its `localStorage`; your own attached media files live in the browser's IndexedDB. There is no account, no server and no cloud copy. See [Privacy](privacy.md) for the exact list of keys and network requests.

## How do I back it up?

**Settings → Between devices → Export JSON.** Keep the dated file outside the browser. Importing it on another device restores objects, shelves, notes and the room. CSV export is for sharing lists with other apps; it does not carry the room or every field. JSON exports carry the names and links of your attached media, not the local files themselves.

## I cleared my browser data. Can I get it back?

Only from a JSON export you made earlier. Memento cannot recover a profile that was wiped externally. Inside the app, **Clear local data** keeps three restore snapshots and a 30-day **Recently removed** tray, but a browser-wide wipe removes those too.

## Why does the first screen already have books in it?

A new browser starts with a sample archive so the room is not empty. The welcome guide says so on its first step. **Settings → Starting over → Start with an empty archive** clears the sample; **Restore the sample archive** puts it back.

## Why are covers missing offline?

Covers come from public catalogs and image sources when the network is available. Already viewed covers are cached. Offline, Memento draws a generated spine; you can also paste a cover URL into the object form. Titles, notes and tags never leave the browser.

## Can I read, watch or listen inside Memento?

Yes — for files you attach yourself. Open an object, edit it, and use **Your copy** to add local files or a direct link. The object card then offers **Read**, **Watch**, **Listen** or **Open** and opens a full-screen reader or player. The reader adds contents, search with highlights, bookmarks, remembered positions and typography controls; comics add a page grid, zoom, rotation, spread, manga direction and auto-advance; the player adds playlists, shuffle, repeat, speed, volume, seek, track filter and resume. Memento never downloads media on its own; local files stay in this browser and are not included in JSON exports. See the [user guide](user-guide.md#9-read-watch-and-listen-to-your-own-files).

## Does it scan barcodes?

Only when the browser implements `BarcodeDetector`. If the button is absent, type the ISBN into the field — lookup still works.

## Why can't I sync two devices?

Sync would need a server and an account, which Memento deliberately does not have. Export JSON on one device and import it on the other.

## Is there a 3D room on every device?

The room needs WebGL and, on first load, a network connection for its code. If either is missing, the flat shelves still work and the room shows a way back to them.

## How do I remove something I added by mistake?

Open the object and use **Remove**, or select several objects and remove them together. They stay in **Recently removed** for 30 days; Undo is offered for 12 seconds.

## Where can I report a problem?

In the project repository. Include the browser, the screen address, exact steps and which `memento-*` key changed. Do not paste a full archive export into a public issue — it contains your notes.
