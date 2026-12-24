# No WebGL in the browser

**Symptom.** The room shows a readable fallback message instead of the 3D scene, while Home shelves work.

**Check**
1. Open `chrome://gpu` (or the browser equivalent) and confirm hardware acceleration is disabled or WebGL is unavailable.
2. In DevTools console run: `document.createElement('canvas').getContext('webgl2') !== null`.
3. Confirm the user is not in a remote-desktop or VM session that blocks the GPU.

**Action**
- Enable hardware acceleration in browser settings and restart the browser.
- If WebGL remains unavailable, explain that this is expected: the fallback is deliberate and the flat Home shelves, library, notes and settings are fully usable.
- No data is affected; nothing needs to be restored.

**Escalation.** If WebGL exists but the room is blank, treat it as a chunk failure: [room-chunk-failure.md](room-chunk-failure.md).
