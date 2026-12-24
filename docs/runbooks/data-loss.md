# Data loss or a wrong import

**Symptom.** Objects are missing, an import overwrote a card, or "Clear local data" was confirmed by mistake.

**Check**
1. Open DevTools → Application → Local Storage → the site origin. Confirm which of `memento-items`, `memento-shelves`, `memento-snapshot` still exist.
2. In the app, open **Settings → Recently removed**. A removal within the session is recoverable there.
3. Open **Settings → Emergency snapshot**. The text says when the daily copy was saved.

**Action**
- *Within 12 seconds of a delete*: click **Undo** in the toast.
- *Later, same browser*: **Settings → Recently removed → Restore**, or **Settings → Emergency snapshot → Restore snapshot** and confirm. The second option replaces the current library, shelves and room with the snapshot.
- *Snapshot missing or too old*: import the most recent JSON export with **Settings → Import archive**. Export first if the current state might still be useful.

**Escalation.** If no export and no snapshot exist, the data cannot be recovered: there is no server copy. Record this in the support reply and point the user to [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).

**Afterwards.** Export a JSON file immediately and note the date in `memento-last-export`.
