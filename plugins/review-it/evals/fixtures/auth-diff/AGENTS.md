# Auth Service Rules

- Never log, print or return raw API tokens or credentials.
- Auth verification failures must return `false` (HTTP 401) and never swallow
  exceptions silently.
