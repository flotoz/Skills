# OWASP Coverage

Open this when the user asks for an OWASP audit or a compliance-style table. The
questions stay in the other references; this file makes sure no category is
forgotten. Report each line as **finding**, **checked, nothing confirmed**, or
**not covered** with the reason. An empty line is not a pass.

## Web applications: OWASP Top 10, 2025 edition

| Category                                   | Check                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| A01 Broken Access Control                  | Owner, tenant and role checks; SSRF; CSRF; CORS                           |
| A02 Security Misconfiguration              | Debug mode, default accounts, XML entities, open storage, headers         |
| A03 Software Supply Chain Failures         | Known CVEs, lock files, CI/CD, install scripts, unpinned downloads        |
| A04 Cryptographic Failures                 | Password hashing, randomness, keys, certificate checks, data in clear     |
| A05 Injection                              | SQL, NoSQL, shell, template, HTML, header: sinks in `languages.md`        |
| A06 Insecure Design                        | Business logic, races, limits, steps that can be skipped                  |
| A07 Authentication Failures                | Fail-open, sessions, reset, OAuth, brute force                            |
| A08 Software or Data Integrity Failures    | Unsafe deserialization, unsigned updates, webhooks without signature      |
| A09 Security Logging and Alerting Failures | Sensitive actions not logged, secrets in logs: usually hardening          |
| A10 Mishandling of Exceptional Conditions  | Checks that pass on error, crashes from one request, errors that tell all |

## APIs: OWASP API Security Top 10, 2023 edition

| Category                                 | Check                                                  |
| ---------------------------------------- | ------------------------------------------------------ |
| API1 Object level authorization          | Every handler that takes an identifier                 |
| API2 Authentication                      | Tokens, keys, reset, limits on login                   |
| API3 Object property level authorization | Fields the caller may set or see                       |
| API4 Unrestricted resource consumption   | Page size, upload size, cost per call, GraphQL depth   |
| API5 Function level authorization        | Admin routes, HTTP methods, internal endpoints         |
| API6 Access to sensitive business flows  | Automated purchase, invitation, sign-up                |
| API7 Server side request forgery         | Any URL, host or webhook given by the caller           |
| API8 Security misconfiguration           | CORS, verbose errors, unused methods                   |
| API9 Improper inventory management       | Old versions, undocumented routes, test hosts          |
| API10 Unsafe consumption of APIs         | Data from a partner trusted more than data from a user |

## Agents, skills and MCP servers

Use [ai-agents.md](ai-agents.md). The OWASP lists for LLM applications, agentic
applications, MCP and skills are linked with their edition in
[sources.md](sources.md); two of them are drafts, so do not present their
numbering as settled.
