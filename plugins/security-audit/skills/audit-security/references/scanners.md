# Scanners

## Contents

- Before running anything
- Commands
- What each tool sends out
- When a tool is missing
- Reading the results

## Before running anything

- **The target can silence the scanner.** Look first for `.betterleaks.toml`,
  `.gitleaks.toml`, `.gitleaksignore`, `.betterleaksignore`, `trivy.yaml`,
  `.trivyignore*`, `zizmor.yml`, `.semgrepignore`, `osv-scanner.toml`, and for
  inline marks (`gitleaks:allow`, `betterleaks:allow`, `trivy:ignore`,
  `zizmor: ignore`, `nosemgrep`, `nosec`). Scan with your own configuration, and
  report what the target's one hides.
- **Run from a temporary folder outside the target**, with the target as an
  argument. Tools read configuration from the current folder, and version
  managers such as mise or asdf can act on the target's own files. If a version
  manager's shim refuses to run, call the installed binary by its full path;
  install nothing and change no global setting.
- **A Git folder received in an archive is hostile input**: its `.git/config`
  can name programs that Git runs. A repository cloned by the user is fine.
- **Flags change between versions.** Check `<tool> --help` when a command fails,
  instead of guessing or dropping the option.

## Commands

`T` is the target path, `OUT` a temporary folder outside it. Run from `OUT`.

**Secrets, whole Git history** (betterleaks, or gitleaks with the same options):

```bash
printf '[extend]\nuseDefault = true\n' > "$OUT/secrets.toml"
betterleaks git "$T" -c "$OUT/secrets.toml" -i "$OUT" --ignore-gitleaks-allow --redact -v --no-banner
betterleaks dir "$T" -c "$OUT/secrets.toml" -i "$OUT" --ignore-gitleaks-allow --redact -v --no-banner
```

`git` reads history, `dir` reads files not committed. Always pass `--redact`.
Never pass `--validation`: it logs in to the live service with the secret.

**Dependencies, misconfiguration** (Trivy):

```bash
trivy fs --scanners vuln,secret,misconfig --include-dev-deps --disable-telemetry --format json -o "$OUT/trivy.json" "$T"
```

Without `--include-dev-deps`, development packages are skipped, although they
run on developers' machines and in CI. `trivy fs` does not read Git history.

**GitHub Actions** (zizmor):

```bash
zizmor --offline --no-config "$T"
```

Offline mode skips the checks that need GitHub, such as known-vulnerable
actions and commits that exist only in a fork: list that as a gap. A
`GH_TOKEN` in the environment turns them on when `--offline` is absent.

**Code patterns** (Opengrep or Semgrep): use rules already on disk, with
`--metrics off` for Semgrep. `--config auto` sends the project URL to the
Semgrep registry to choose rules: ask first.

**Others when present**: `hadolint` for Dockerfiles, `actionlint` for workflows,
`osv-scanner`, `npm audit`, `pip-audit`, `govulncheck`, `cargo audit`,
`checkov`, `kubescape`.

## What each tool sends out

| Tool                                       | Leaves the machine                                     |
| ------------------------------------------ | ------------------------------------------------------ |
| betterleaks, gitleaks (without validation) | Nothing                                                |
| Trivy                                      | Database download; matching is local. May query Maven  |
| zizmor `--offline`                         | Nothing                                                |
| osv-scanner (default)                      | Queries built from the dependency list: ask first      |
| `npm audit`                                | Package names and versions, to the registry set in the |
|                                            | target's `.npmrc`: read that file, then ask            |

A database download needs no permission; a list with private package names does.

## When a tool is missing

Install nothing. Continue by hand, and put the loss in the coverage table.

| Missing               | Do instead                                                                | Lost                                    |
| --------------------- | ------------------------------------------------------------------------- | --------------------------------------- |
| Secret scanner        | Search the history by pattern, below                                      | Entropy and provider rules, encodings   |
| Vulnerability scanner | List versions; look an advisory up online only if the user agrees         | Known CVEs: not checked                 |
| zizmor                | Read every workflow with [supply-chain-and-ci.md](supply-chain-and-ci.md) | Less common triggers, action advisories |
| Misconfiguration scan | Read the files with [infrastructure.md](infrastructure.md)                | Long-tail provider rules                |

Never state a CVE from memory as a result. "Version X is old, not checked
against an advisory database" is the honest form.

History search that prints the place and never the value:

```bash
git -C "$T" log --all --no-ext-diff --no-textconv -p -U0 --format='commit %h' |
  awk '/^commit /{c=$2} /^\+\+\+ /{f=$2}
    /^\+/ && /gh[pousr]_[A-Za-z0-9]{20}|github_pat_|AKIA[0-9A-Z]{16}|xox[abprs]-|sk-[A-Za-z0-9_-]{20}|sk_live_|AIza[0-9A-Za-z_-]{30}|glpat-|npm_[A-Za-z0-9]{30}|-----BEGIN [A-Z ]*PRIVATE KEY/{print c, f}' | sort -u
```

Add the providers the project uses, and check `.env*`, key and dump files with
`git log --all --diff-filter=A --name-only`.

## Reading the results

- Merge duplicates: one root cause is one finding, however many tools saw it.
- A clean result counts only if the tool really read the target. Check the count
  of files, commits or packages it reports; zero lockfiles is not zero CVEs.
- Exit codes differ: for several tools a non-zero code means "found something",
  not "failed". Read the output.
