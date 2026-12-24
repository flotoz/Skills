# Containers, Kubernetes, Terraform and Cloud

Files describe intent; the deployed state can differ. Report what a file proves,
and make a hypothesis of anything that depends on the live environment. Never
run `terraform plan`, `helm install` or cloud commands for an audit: they can
run providers or need production credentials.

## Containers

- Secrets in `ARG`, `ENV`, copied files or an earlier layer: deleting a file in
  a later layer leaves it in the image. `COPY . .` without a `.dockerignore` can
  include `.env` and `.git`.
- Docker socket, host paths, `privileged`, or host network given to a container
  that handles outside input: control of the host.
- Ports published on all interfaces for a database, cache or admin tool.
- Compose defaults with a known password on a reachable service.
- Root user, tags instead of digests, no health check: hardening, unless another
  finding becomes worse because of them. Say which one.

## Kubernetes

- `cluster-admin` or wildcard roles for a workload, or rights to create pods or
  read secrets; the service account token mounted where it is not needed.
- Privileged pods, `hostPath`, host namespaces, added capabilities.
- Services of type `LoadBalancer` or an `Ingress` for internal tools.
- Secrets in plain manifests, `ConfigMap` or Helm values: base64 is not
  encryption.
- No network policy between tenants that must be isolated.

## Terraform and cloud policies

- Public storage, snapshots or databases; `0.0.0.0/0` on administration ports.
- `Action: "*"` with `Resource: "*"`; the right to pass or edit roles, which lets
  a small identity become a large one.
- Trust policies for CI identities: the subject must name one repository and one
  branch or environment, not `repo:org/*`.
- Unencrypted or committed state files: state holds secrets in clear text.
- Metadata service version 1 still allowed beside an SSRF: chain the two.
- Modules and providers without a pinned version or a lock file.

## Edge and hosting

- Preview deployments and staging that use production data without a login.
- An origin server reachable directly, behind the firewall or proxy that is
  supposed to protect it.
- Application code that trusts `X-Forwarded-*` or an identity header: is it
  certain that only the proxy can set it? If the files do not show it, that is a
  hypothesis for the owner.
