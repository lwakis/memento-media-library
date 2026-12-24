# Voice and glossary

Memento speaks like a calm person showing you around their own shelves. Short, concrete sentences. No hype, no scolding, no "Oops!". When something fails, say what happened and what still works.

## Rules

1. **Name the thing, not the technology.** "Your archive is saved in this browser", not "localStorage write succeeded".
2. **Say what survives.** In any destructive dialog, list what is removed and what is kept. An action with Undo says so; never write "cannot be undone" on a dialog that offers Undo.
3. **Keep verbs stable.** A button and the confirmation that follows it use the same verb: "Clear local data" → "Clear local data?". Do not promise "Replace" and then ask "Merge?".
4. **Never blame the visitor.** "That file could not be read" rather than "Invalid input".
5. **Counts are plural-aware.** `count(n, 'objects')` / `tp('objects', n)` handle Russian's three forms. Do not paste `n + ' objects'` into JSX.
6. **Interface words are translated; visitor words are not.** Titles, notes, quotes, tags and shelf names the visitor typed stay byte-for-byte. Old English placeholders from earlier profiles ("Unknown creator", "n.d.", "Unsorted") are missing values and render through `src/lib/display.ts` in the current language.
7. **No dark patterns.** No cookie banner, no urgency, no pre-checked sharing. Exports are offered, never pushed.

## Glossary

| English | Russian | Use it for | Do not use |
| --- | --- | --- | --- |
| archive | архив | The whole collection, everywhere in the UI | library (only in "library card" contexts) |
| object | объект | One card: book, film, game, record | item, entry, thing |
| shelves | полки | The visitor's own groupings | collections (except Smart lists) |
| bookcase | шкаф | The 3D cabinet and its settings | case, cabinet |
| tag / label | метка | A word attached to an object | category (that is a filter) |
| Smart lists | Умные списки | Generated groupings | collections |
| Recently removed | Недавно удалённые | The 30-day trash | recycle bin, trash (in user-facing copy) |
| reading | чтение / прочтение | A pass through a book | session (only for the focus timer) |
| cover | обложка | Artwork from a network source | image, poster |
| backup | резервная копия | A JSON export the visitor keeps | sync, cloud |

## Numbers and dates

- Counts use `count(n, key)`; dates use `formatShort`, `formatDayHeading`, `formatMonth` from `src/lib/dates.ts`.
- Russian day headings are uppercase: `ЧЕТВЕРГ, 17 ДЕКАБРЯ 2026`.
- Keep units next to numbers: "12 seconds", "30 days", "90%".

## Errors and confirmations

Errors use a steady shape: `That file ...`, `Title: ...`, `Nothing on Open Library for "..."`. The error toast carries a warning icon and stays 8 seconds; ordinary messages stay 2.3 seconds; messages with Undo stay 12 seconds. Only three toasts are kept at once so an older Undo is never silently pushed away.
