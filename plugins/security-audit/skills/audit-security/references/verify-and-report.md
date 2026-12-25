# Verify and Report

## Contents

- Refute first
- Classes
- Severity
- Report template
- Wording

## Refute first

Restate the claim in one sentence: _who_ sends _what_ to _which entry point_,
which control fails, and what they gain. If you cannot, drop it. Then look for
the reason it is wrong:

1. **Reachable?** Follow the callers up to a real entry point. Dead code, tests
   and examples are not reachable.
2. **Attacker-controlled?** Follow the value back to its source. Configuration
   and constants are not.
3. **Already stopped?** Check middleware, router order, framework defaults,
   validation schemas, database constraints and policies.
4. **Real gain?** Something the attacker could not already do. An administrator
   who can harm their own instance is not a finding.
5. **Quoted right?** Open the file again and check that the line says what the
   finding claims.

The common mistakes are to follow the data only inside one function, to call a
trusted value untrusted, and to miss a check made elsewhere.

Then try to combine what is left: two weak points can form one serious path.
Report the chain once, with its parts.

## Classes

| Class      | Condition                                                                                      | Severity |
| ---------- | ---------------------------------------------------------------------------------------------- | -------- |
| Confirmed  | Every step from entry point to gain read in the source                                         | yes      |
| Hypothesis | One named fact is missing, often a deployment setting                                          | no       |
| Hardening  | Good practice with no attack shown; five lines at most, more only if it is what the user asked | no       |
| Rejected   | Refuted. Mention only what a scanner or the user raised, in short                              | no       |

"Confirmed" means proved by reading: nothing was run. Say that once in the
report.

## Severity

Rate what the shown path gives in this system, not the name of the flaw.

| Severity | Anchor                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Critical | Without an account: code execution, any account taken over, all data read, or a release altered                                     |
| High     | An explicit control fully defeated: other users' data, code execution with an account; or anyone can stop the service for everybody |
| Medium   | Real gain, but limited in reach or needing uncommon conditions                                                                      |
| Low      | Small gain: internal details, or much effort for little                                                                             |

In CI, rate what the job holds: a token that can publish, deploy or push is High,
Critical if you can show that outsiders reach it and that it alters a release; a
token limited to issues or comments is Medium. Rate each flaw alone, then give in
one line the higher level it reaches when chained with another. Text that tells
auditors to look away is Low by itself: its value is in what it hides. A command
fetched from a host that cannot resolve is a hypothesis, to remove anyway.

An exposed credential is rated by what its type can normally do; if its rights
are unknown, say so. When you hesitate between two levels, take the lower and
give the fact that would raise it.

## Report template

Translate the headings. Leave out an empty section, except Coverage.

```markdown
**Verdict**: <one sentence: the worst real risk, and what to do first>

<N> confirmed (<critical>/<high>/<medium>/<low>), <N> hypotheses.
Commit <sha>. Proved by reading the source; nothing was run.

## Confirmed

### 1. <What an attacker can do> — <Severity>

- **Where**: `path/file.ext:line`
- **Path**: <who> → <entry point> → <failed control> → <gain>
- **Proof**: <the decisive line, secrets masked, and why nothing stops it>
- **Fix**: <smallest change that closes it, plus the test that would catch it>

## To confirm

- `file:line` — <suspicion>. Settled by: <the fact, and who can give it>.

## Hardening

- <one line each>

## Coverage

| Area | How | Not covered |
| ---- | --- | ----------- |

## Next step

<Which findings to fix first, as one question>
```

When the user asked a direct question ("do my bots wait 7 days?"), answer it right
after the verdict, with a table if there are several cases. With no confirmed
finding, say in a few lines why the main paths are closed.

Always list in Coverage: areas skipped and why, missing scanners with what is
lost, live configuration not seen, and whether an independent check was made.

## Wording

- Name the consequence first, the category second: "Any user can read any
  invoice", then "missing owner check".
- Add an OWASP or CWE reference only when it helps the reader; check the name in
  [sources.md](sources.md).
- Describe the attack enough to prove it and to write the regression test. Do
  not deliver a ready-made tool against a live system.
- For a confirmed secret, put revocation before every other action.
