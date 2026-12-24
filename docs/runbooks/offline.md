# Offline and first run

**Symptom.** The user opens the app without a network and sees fallback spines or a blank cover area.

**Check**
1. Confirm the app shell loaded at all — navigation should work.
2. Confirm the service worker is registered: DevTools → Application → Service Workers.
3. Check that the browser context is HTTPS or localhost; remote HTTP does not register a worker.
4. Check whether the cover was ever viewed online — only previously seen images are cached.

**Action**
- If the shell does not load, the visitor has never opened the app online on this device: ask them to connect once.
- If covers are missing, explain that Memento uses a generated spine offline; previously cached covers return automatically.
- The 3D room uses procedural textures and works offline once its chunk is cached.
- No archive data depends on the network; editing and exporting work offline.

**Escalation.** If the shell fails to load while online as well, follow [room-chunk-failure.md](room-chunk-failure.md) and check the host's SPA rewrite.
