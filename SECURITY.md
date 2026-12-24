# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.1.x | Yes |
| < 1.1 | No |

Memento is a static, local-first web app: there is no backend, account system or
server-side database. The main risks are in the browser: cross-site scripting
through imported content, service-worker cache poisoning, unsafe handling of
archive files and dependency vulnerabilities.

## Reporting a vulnerability

Please do **not** open a public issue for a security problem.

Use GitHub's private vulnerability reporting:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Describe the issue, the affected version and the browser, and include a
   minimal reproduction if possible.

If private reporting is unavailable, contact [@lwakis](https://github.com/lwakis)
through GitHub and ask for a private channel before sharing details.

Please do not include real archive exports, notes or personal data in a report.
Use the sample archive or a minimal synthetic file instead.

## What to include

- Affected version and build date (shown on **About**).
- Browser and operating system.
- Steps to reproduce and the expected vs actual behaviour.
- Whether the issue needs a malicious archive, a crafted cover URL, a shared
  link, a compromised dependency or physical access to the browser profile.

## Scope

In scope:

- Cross-site scripting or HTML injection through titles, notes, tags, imported
  CSV/JSON, challenge files or cover URLs.
- Service-worker cache poisoning or stale-asset attacks.
- Archive import/export path traversal, prototype pollution or unsafe parsing.
- CSP, header or deployment configuration issues in `netlify.toml`.
- Vulnerabilities in production dependencies (`npm audit --omit=dev`).

Out of scope:

- Data loss caused by clearing the browser profile (documented in
  [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).
- Issues that require a compromised browser extension or a rooted device.
- Reports about third-party cover services themselves; report those to the
  service owner.

## Response

The maintainer aims to acknowledge a report within 7 days and to publish a fix
or mitigation as soon as practical. Please allow time for a release before
disclosing the issue publicly.
