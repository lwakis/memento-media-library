# Browser refuses to store data

**Symptom.** A banner says changes live in this tab only; edits vanish when the tab closes.

**Check**
1. DevTools console: `localStorage.setItem('memento-probe','1')` — does it throw?
2. Check for private/incognito mode, a "block third-party cookies" policy, or a browser extension that clears storage on exit.
3. In the app, `storageHealthy()` being false confirms a refused write; the banner is driven by it.

**Action**
1. Export a JSON file **immediately** — the in-memory copy is all that exists.
2. Switch to a normal window or allow site storage for this origin.
3. Reopen the app and import the JSON file.
4. Confirm the banner disappears after a new edit.

**Escalation.** If storage is allowed but writes still fail, the profile may be read-only on disk. Record the browser, OS and error text and treat it as an environment issue, not an app bug.
