---
id: ADR-102
title: The certificate check is a public path on the Dokploy app, not an app of its own
date: 2026-12-23
status: accepted
area: Security and auth
supersedes: [ADR-093]
extends: [ADR-050]
---

# ADR-102 — The certificate check is a public path on the Dokploy app, not an app of its own

**Context:** Let's Encrypt must reach one path on the dashboard's address
without signing in, or its certificate can't be renewed (ADR-093). In
December 2026 the only way was a second Access application with a policy
that let everyone through. Cloudflare's Security Insights rates any such
policy Critical ("Overprovisioned Access Policies"), however narrow the
path. The policy was also reusable: attached to another application by
mistake, it would have opened that one to everyone. On 2026-12-09 Cloudflare
added public path overrides: a path can be opened on the application that
guards the host.

**Decision:** The `Dokploy` application carries one override,
`/.well-known/acme-challenge/*`, public
([access.tf](../../ops/terraform/cloudflare/access.tf)). The application
`Dokploy certificate check` and the policy `public` are deleted. The WAF rule
that refuses the path over HTTPS stays
([rules.tf](../../ops/terraform/cloudflare/rules.tf)): over HTTPS the path
would reach Dokploy with no sign-in in front. The rule relies on Cloudflare's
URL normalization, which must stay on; Terraform doesn't manage that setting.

**Rejected:**

- Keep the second application and archive the finding as an accepted risk:
  it works, but keeps a policy for everyone that only a comment stops from
  being reused.
- DNS-based checks: still a Cloudflare token on the server that can edit
  our DNS (ADR-093).

**Consequences:** Every Access policy now names who it lets in. Nothing more
is open than before; the bare directory no longer is. It needs version 5.30.0 or later of
the `cloudflare` Terraform provider. Cloudflare's documentation doesn't say
whether an override also skips Access's redirect from HTTP to HTTPS, which
the check depends on, so the apply is followed by the three requests in
[SERVER.md § 9](../infra/SERVER.md). If the plain HTTP one redirects, this
change is reverted: Traefik renews about 30 days before the certificate runs
out, so there is time.

**Revisit when:** a renewal fails, or Cloudflare changes how overrides match
a path.
