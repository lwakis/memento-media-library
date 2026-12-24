# Runbook: domain or TLS certificate expiry

Memento does not ship a certificate. TLS is terminated by the static host, so this runbook is about the deployment, not the source tree.

## Check the dates

```bash
# Prints the subject and the "notAfter" date of the live certificate.
echo | openssl s_client -servername <host> -connect <host>:443 2>/dev/null \
  | openssl x509 -noout -subject -dates
```

Record the host, registrar, renewal date and owner in [deployment.md](../deployment.md) → Deployment inventory. If that table is empty, filling it is step zero.

## Certificate expired or about to expire

1. Log in to the host named in the deployment inventory and renew the certificate. On Netlify, the managed Let's Encrypt certificate renews automatically — confirm the domain is still active and DNS still points at the host.
2. Verify with the `openssl` command above and by opening `/#/about` in a browser: the padlock must be valid.
3. Service workers only register in a secure context. After a certificate problem, open the app once over HTTPS so `secureContext()` passes and the worker can reregister.
4. If an old worker kept serving a stale shell, use the update banner's **Reload**. Last resort: hard reload once.

## Domain expired

1. Renew with the registrar listed in the deployment inventory. DNS changes can take up to 48 hours.
2. Keep the previous static artifact ready; no build change is needed for a domain renewal.
3. Until DNS resolves, the archive still works from any other static host — copy `dist/` there and set `VITE_BASE` if serving from a subdirectory. See [deployment.md](../deployment.md).

## Afterward

- Add the new renewal date to [lifecycle-calendar.md](../lifecycle-calendar.md).
- Write a short entry in [decision-log.md](../decision-log.md) with the date, owner and duration of the incident.
