# Application Code

For each entry point, follow the input to where it acts. The questions below are
ordered by what automated tools miss most.

## Contents

- Access control
- Authentication and sessions
- Injection
- Requests, files and parsers
- Business logic and state
- Cryptography and data exposure
- Browser side
- Not a vulnerability by itself

## Access control

- Compare every handler with its neighbours. One route that loads by `id` alone
  while the others also filter by owner or tenant is the most common serious
  flaw. Check read, update, delete, export and bulk paths separately.
- Where is the check made: router, middleware, query, database policy? Look for
  the path that goes round it: background job, GraphQL resolver, internal
  endpoint, websocket, older API version.
- Can the caller set fields they should not (`role`, `user_id`, `price`) through
  a body copied into a model? Does the response return fields they should not
  see?
- With row-level security (Supabase, Postgres): is it on for each exposed table,
  does the policy test the owner, and is a key that bypasses it reachable from
  the browser?

## Authentication and sessions

- Read every `catch`, default and early return in the authentication path.
  Failing open is the pattern to hunt: decode instead of verify, `return true`
  on error, a check skipped when a header or setting is missing.
- Tokens: signature verified, algorithm fixed by the server, issuer, audience
  and expiry checked, secret with no hard-coded fallback.
- Password reset, invitation, magic link, email change, OAuth `state` and
  `redirect_uri`: single use, bound to the account, expiring.
- After logout, password change or removal from a team, do old sessions, API
  keys and cached permissions still work?

## Injection

- SQL, NoSQL, shell, template, LDAP, header, log parser: is attacker text placed
  in the _structure_ or passed as a _value_? Look at raw-query escape hatches in
  ORMs, dynamic column and table names, and `shell: true`.
- Arguments that start with `-` can inject options even without a shell.
- Second-order: a value stored safely, then concatenated later by a job.

## Requests, files and parsers

- SSRF: can the attacker choose the host or scheme? Check redirects, DNS that
  changes between check and use, IPv6 and cloud metadata addresses. Returning
  the response body makes it worse.
- Paths: is the resolved path compared with the allowed folder, after decoding
  and symlinks? Archive extraction has the same flaw.
- Uploads: type decided by the server, stored where nothing executes or renders
  it on the main origin.
- Unsafe deserialization (`pickle`, Java objects, `unserialize`, YAML loaders
  that build objects), XML external entities, and unbounded parsing.

## Business logic and state

- Check then act on money, stock, coupons, quotas or votes without a
  transaction, lock or unique constraint: two parallel requests both pass.
- Negative, zero, huge or repeated values; steps skipped or replayed; a price or
  status trusted from the client.
- Webhooks: signature verified on the raw body, replay refused.
- Can one bad request stop the process for everyone? Look for errors that no one
  catches in asynchronous handlers: check what the framework version in use does
  with them.
- An allowlist looked up in a plain object also answers to inherited names
  (`constructor`, `__proto__`) in JavaScript.
- Expensive operations that an anonymous user can trigger without limit.

## Cryptography and data exposure

- Tokens from a non-cryptographic random source; passwords in a fast hash; a
  fixed IV or nonce; disabled certificate checks.
- Secrets or personal data in logs, errors, analytics, client bundles, source
  maps or public buckets. Check variables with a public prefix
  (`NEXT_PUBLIC_`, `VITE_`).
- Debug mode, admin consoles, sample accounts or API documentation reachable in
  production.

## Browser side

- XSS where escaping is switched off: `dangerouslySetInnerHTML`, `v-html`,
  `|safe`, `innerHTML`, `javascript:` URLs, Markdown rendered as HTML.
- State changes authenticated by cookie without CSRF protection.
- CORS that reflects the origin and allows credentials.
- `postMessage` handlers that do not check the origin.

## Not a vulnerability by itself

Reject these unless you can show the attack:

- Values set by the operator: environment, configuration, constants.
- `md5` or `Math.random()` for a cache key, an ETag or a display choice.
- Dynamic SQL built only from an allowlist or from constants.
- Output already escaped by the framework; a query already parameterized.
- A missing check in browser code when the server enforces it.
- Test data and documented placeholders, once you have checked they are unused
  outside tests.
- A missing header, rate limit or log line with no attack it enables: hardening.
