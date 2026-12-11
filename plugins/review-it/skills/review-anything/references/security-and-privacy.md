# Security, Supply Chain and Privacy Review Rubric

Use this rubric when reviewing authentication/authorization, endpoints,
permissions, CI/CD workflows, third-party integrations, MCP servers, or data
handling involving secrets or personal data.

## 1. High-signal review angles

1. **Trust boundaries & auth**: missing authentication, broken authorization
   (IDOR, privilege escalation, tenant bleed), fail-open error paths, weak
   token/session verification, non-constant-time secret comparison.
2. **Input & execution safety**: SQL/command/template/prompt injection, SSRF,
   path traversal, unsafe deserialization, untrusted data treated as
   instructions.
3. **Secrets & personal data**: hardcoded credentials, secrets logged or
   returned in errors, PII over-collection or retention without purpose,
   unencrypted sensitive transfers.
4. **Supply chain & CI/CD**: unpinned dependencies or GitHub Actions, piped
   remote download-to-shell commands, disabled TLS verification, overly broad
   CI token permissions, unvetted external endpoints or MCP servers (OWASP
   Top 10 & ASI04).
5. **Blast radius & least privilege**: irreversible writes, destructive ops,
   or external side effects lacking confirmation, rate limits, or rollback.

## 2. False positives — DO NOT flag

- Theoretical attacks requiring full local root/admin compromise already.
- Generic compliance checklists unrelated to the reviewed change or system.
- Known test/synthetic placeholder strings clearly marked as fixtures.
