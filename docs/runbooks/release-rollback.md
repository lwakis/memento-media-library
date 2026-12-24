# Rolling back a bad release

**Symptom.** A new version breaks a core flow, shows the wrong version on About, or fails the post-deploy smoke check.

**Check**
1. Open `#/about` and read version, date and mode. Confirm the deployed build is the intended one.
2. Reproduce the failure on a clean browser profile; rule out stale service-worker cache by clicking **Reload** on the update banner once.
3. Confirm the previous artifact exists in CI/release storage (`memento-v<previous>.zip`).

**Action (engineering rollback)**
1. Replace the served files with the previous `dist/` artifact.
2. Invalidate the host cache if the host supports it.
3. The older worker sees a different `BUILD_ID`, clears newer caches and announces itself; verify with one reload.
4. Re-run the deployment smoke check: `/`, `/#/about`, `/#/search?q=dune`, offline shell, no console errors.
5. Mark the bad release as deprecated in the changelog and open an incident note in the decision log.

**Action (data rollback)**
- Application data was not changed by the deploy. If a user lost data during the incident, use [data-loss.md](data-loss.md) instead.

**Escalation.** If the previous artifact is missing, rebuild it from the previous release tag following [release-process.md](../release-process.md) step 4, then publish. Never ship a hotfix by editing files on the host.
