# Memento user guide

Nine short tasks. Memento runs entirely in one browser; there is no account and no automatic cloud backup.

## 1. Add your first object

Use the `+ Add to archive` button in the header. Give the object a title and a kind (Book, Manga, Comic, Movie, TV Series, Anime, Game, Music Album). The other fields are optional. Type a title and Memento asks the free catalog for that kind — Open Library and Google Books for print, AniList for manga and anime, Wikipedia and TVmaze for series, Wikipedia for films, Wikipedia and CheapShark for games, iTunes and Wikipedia for albums — and fills the empty fields. If you paste an ISBN, Open Library fills the edition, publisher and cover. A duplicate title opens the existing card instead of creating a second copy.

## 2. Import a shelf

**Settings → Bring a shelf over** accepts Goodreads and Letterboxd CSV exports. A preview shows what will be added and what was skipped before you commit. Merging never duplicates an object that is already in the archive.

## 3. Find anything

`⌘K` / `Ctrl K` or `/` opens search. One box searches titles, creators, series, tags, genres, ISBN, notes and quotes. Results are split into objects and lines you kept. The query lives in the address: `#/search?q=dune` can be pasted into a message.

## 4. Filter and sort the library

Open **Library** and use the section pills (All, Books & Manga, Films & TV, Games, Music), then the year, genre, shelf, status, tag and 5★ filters. The sort select has eight options. Everything is written into the hash address, so reload and Back restore the same view. **Saved views** in the filter row keeps a combination under a name. Series boards appear on the Library page for books and manga; **Smart lists** keeps the generated collections; the wishlist lives on Home; the year-in-review summary lives on **Timeline**.

## 5. Track reading

On Home, the goal card shows the yearly target. You can add page, minute and series targets and choose which kinds count. On an object card use `+10 pages` and `Mark finished`; the status history keeps the trail. Cards with attached media and progress show a direct **Continue** action that opens the reader or player. Inside the reader or player, **Mark finished** appears at the end of a book, volume or video, and finishing a series volume offers the next volume. Time spent in the reader is added to the current reading pass as minutes. The journal on the card pins a thought to a page number.

## 6. Make a backup

**Settings → Export archive** downloads a JSON file with objects, shelves, the room, reading positions, notes, preferences, wishlist, saved views, room looks, goal and accessibility settings. Do this regularly — it is the only real backup. CSV exports are available for the library, reading history, Goodreads and Letterboxd. The compact banner at the top of every screen reminds you when 30 days have passed; **Later** hides it for the session.

## 7. Restore or move to another device

On the new device, open **Settings → Import archive…** and pick the JSON file. If this browser already holds objects, the dialog asks you to choose: **Merge instead** keeps both copies and merges reading positions, **Replace library** discards the current one and replaces preferences too. Nothing is overwritten without that choice, and Undo restores the previous preferences.

If you changed something by mistake inside the same browser, use **Recently removed → Restore**. Removed objects stay there for 30 days, and **Empty trash** clears the tray after a confirmation that offers Undo for 12 seconds. **Restore latest snapshot** brings back the last daily copy; three restore points are listed when more than one exists. Snapshots survive a reset inside the app, but not a wiped browser profile.

## 8. Make it yours

**Settings** groups its sections into **Look & language**, **The archive** and **Tools & extras**. It holds the light/dark theme, language (English/Russian), text size (90–120%), backup and import, the reading goal, accessibility, room looks, encrypted backup, Calibre import and installation. Collector fields (ISBN, publisher, format, language, location, loan, price and custom fields) sit under **More details** in the add/edit form. The sidebar collapses; on a phone, use the bottom bar and the **More** sheet. `?` lists all keyboard shortcuts, `Esc` closes a dialog, and arrow keys walk the library grid. The 3D room keeps its own atmosphere controls behind **Atmosphere mode**. **Interface language** switches the shell between English and Russian; your own titles and notes stay untouched.


## 9. Read, watch and listen to your own files

Memento never downloads books, comics, films or music on its own. If you already have a file you are allowed to use, attach it to an object and open it inside the app.

In the add/edit form, find **Your copy**. Use **Add files** to pick one or more local files, or paste a direct link and press **Add URL**. Supported local formats: EPUB, PDF, TXT/Markdown, CBZ/ZIP image archives, images, audio and video. For a link, choose **Auto** or pick the type yourself. Local files stay in this browser's IndexedDB and are never uploaded; JSON exports carry their names and links, not the files. A direct link is requested only when you open the object.

Open the object card and press **Read**, **Watch**, **Listen** or **Open**; a card with progress also offers **Continue**. The reader and player fill the screen and work on a phone:

- **EPUB** — chapter by chapter, with a table of contents, search across the book with highlighted matches, bookmarks, remembered chapter and scroll position, reading time, text size, line height, four fonts (serif, sans, literary, monospace), narrow/wide measure, justification, five backgrounds (paper, sepia, dark, night, green), left-to-right/right-to-left direction and a reset button. Internal chapter links jump inside the book; arrow keys, PageUp/PageDown, Home/End and swipes turn chapters. Select text to **Save quote**, or open **Add a note** to write a note tied to the chapter. Direction, spread and layout are shared by default; **Remember for this series** keeps its own settings for every volume in the series.
- **PDF** — the browser's own viewer, plus download and open-in-new-tab actions.
- **Comics and manga** — CBZ/ZIP archives or a set of image files. A page grid with thumbnails, a jump-to-page field, a page slider and bookmark marks; zoom with buttons, pinch, double-click or Ctrl/⌘+wheel; drag to pan when zoomed; rotate; fit width/page/original; reading direction left to right or right to left; page layout single page or two-page spread with an optional standalone first page; **Manga mode** preset (right-to-left, spread, standalone cover); vertical scroll for webtoons; auto-advance slideshow; neighbour preloading; tap zones (left/right turn pages, centre hides the chrome); a reset button; and keyboard shortcuts (arrows, PageUp/PageDown, Home/End, +/−, 0, R, Space, B, G, S, M, V, H, P). **Add a note** writes a journal entry tied to the current page, and **Remember for this series** keeps direction and layout for the whole series.
- **Text** — TXT and Markdown with the same typography and themes; Markdown renders headings, lists, quotes, code and links safely, and search highlights matches. Select text to **Save quote**, or use **Add a note** to write a note tied to the file.
- **Audio and video** — a playlist for albums and series, with previous/next, automatic advance, shuffle, repeat off/all/one, playback speed, volume/mute, ±10-second seek, track filter, remembered playback position with **Start over**, Media Session lock-screen controls and a download link. The last video track offers **Mark finished**.
- **Listen in the room** — send an audio album from the player or the object card to the 3D room. A compact vinyl player appears over the room, the turntable stands beside the shelves, the full player is one click away, and the room player also publishes Media Session metadata and play/pause/next/previous/seek controls.
- **Links and other files** — open the link or download the local file.
- **Everywhere** — fullscreen, a shortcuts panel (press `?`), a progress bar, a source picker when an object has several files, and **Mark finished** at the end of a book, volume or video. Reader settings (including per-series overrides) persist in `memento-reader`; positions, bookmarks and reading minutes persist in `memento-reading`.

CBR/RAR archives and DRM-protected EPUB/PDF files are not opened; convert them to CBZ or an unprotected file first. Removing an object keeps its files in **Recently removed** until you empty the tray; **Clear local data** removes every stored file.

## Where to get help

- [Known issues](../KNOWN_ISSUES.md) — limitations and workarounds.
- [About](http://localhost:5173/#/about) in the app — where data and covers come from.
- [Changelog](../CHANGELOG.md) — what changed in 1.1.0.
