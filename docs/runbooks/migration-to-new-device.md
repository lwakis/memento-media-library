# Moving to another device

**Symptom.** The user wants the same archive on a phone or a second computer.

**Check**
1. Confirm there is no automatic sync ([KNOWN_ISSUES.md](../KNOWN_ISSUES.md)); the move is a file copy.
2. On the source device, open **Settings → Between devices** and note the object/shelf counts.

**Action**
1. Click **Export to carry over**; save the JSON file (for example in a password manager or a trusted cloud drive of the user's choosing).
2. On the new device, open Memento once online so the service worker can cache the shell.
3. Open **Settings → Import on this device** and pick the file.
4. Confirm the counts match the source, then open `#/about` and check the version/date.
5. On the source device, disable or archive the old copy if the user intends to use only the new one — two devices will diverge because there is no sync.

**Escalation.** If the import reports a broken file, check that it is the JSON export (not the CSV) and that it was not truncated during transfer. The app refuses malformed JSON without changing existing data.

**Related:** [data-loss.md](data-loss.md) for recovering the source copy.
