# Room chunk fails to load

**Symptom.** The room area shows an error with a retry button; the rest of the archive works.

**Check**
1. Open DevTools → Network and filter for `Room3D-*.js`. Look for a failed (4xx/5xx) or aborted request.
2. Confirm the deploy served the whole `dist/assets/` folder.
3. If serving from a subdirectory, confirm `VITE_BASE` was set at build time.

**Action**
1. Click **Retry** in the room boundary — it reloads the page.
2. If the request is still 404, re-upload `dist/` and verify the asset path in the HTML.
3. If the request is 200 but the room is blank, check the console for a WebGL error and follow [webgl-fallback.md](webgl-fallback.md).
4. The flat archive remains usable throughout; tell the user to open Home while the chunk is fixed.

**Escalation.** Attach the failing URL, status code and browser version to the issue. See ADR-0003 for why the chunk is separate.
