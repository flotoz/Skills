# Dependencies, Secrets and CI/CD

## Contents

- Dependencies
- Release age
- Secrets
- GitHub Actions
- Other CI systems
- Releases and repository settings

## Dependencies

- **Known vulnerabilities: decide whether the code reaches them.** For each
  serious advisory, read which function and which input it needs, then search
  for that use.

  | Result                                           | Class                                           |
  | ------------------------------------------------ | ----------------------------------------------- |
  | Vulnerable function called with attacker input   | Confirmed, rated by impact here                 |
  | Used, but the input or the version is uncertain  | Hypothesis                                      |
  | Function never called, or only with fixed values | Not reached: one line, "update when convenient" |

  Do not copy the advisory's severity: it rates the worst case, not this code.
  Raise the priority if the CVE is in CISA's KEV catalog (known exploited).

- **Missing or incomplete lockfile**: when it lists only the direct packages,
  scanners say nothing about the indirect ones, where most advisories are. Say
  so in the verdict of this area, not only in Coverage, and offer to resolve the
  full tree: on a copy of the manifest alone, in the temporary folder, without
  install scripts (`npm install --package-lock-only --ignore-scripts` or the
  equivalent). It sends package names to the registry, so ask first.

- **Install-time risk**: no lockfile, a lockfile that disagrees with the
  manifest, `resolved` URLs outside the expected registry, packages from Git or
  a URL, new install scripts, a registry changed in `.npmrc` or `pip.conf`.
- **Name risk**: a private package name that could be registered publicly, or a
  name close to a popular one. Never install a package to check it.
- Remote scripts piped straight into a shell, and downloads without a checksum, in scripts, Dockerfiles or docs
  that users copy.

## Release age

Most hijacked packages are found and removed within hours or days, so a version
that waits a few days is rarely one of them. Check every path by which a new
version enters: the update bot, the package manager on a developer's machine, and
CI. The scan prints one line for each; it cannot see personal settings such as
`~/.npmrc`, nor what a shared Renovate preset holds.

| Where      | Setting                                                            | Unit             | When it is absent       |
| ---------- | ------------------------------------------------------------------ | ---------------- | ----------------------- |
| Dependabot | `cooldown.default-days`                                            | days             | 3 days on GitHub.com    |
| Renovate   | `minimumReleaseAge`, or the preset `security:minimumReleaseAgeNpm` | text, "3 days"   | no wait                 |
| npm        | `min-release-age` in `.npmrc`                                      | days             | no wait                 |
| pnpm       | `minimumReleaseAge` in `pnpm-workspace.yaml`                       | **minutes**      | 1440 on recent versions |
| Yarn       | `npmMinimalAgeGate` in `.yarnrc.yml`                               | text, or minutes | depends on the version  |
| Bun        | `minimumReleaseAge` in `bunfig.toml`                               | **seconds**      | no wait                 |
| uv         | `exclude-newer` in `uv.toml` or `[tool.uv]`                        | text or a date   | no wait                 |
| pip        | `--uploaded-prior-to`                                              | `P3D` or a date  | no wait                 |

Checked on 2026-12-25; read the page in [sources.md](sources.md) before giving a
setting to the user. The units differ: `7` is a week for npm and seven seconds
for Bun.

- **Class it as hardening.** It becomes part of a finding when the path is
  complete: the bot merges by itself with no wait, or a job holding secrets
  installs without the lock file (`npm install` instead of `npm ci`).
- A bot that waits does not protect a hand-made `npm install`, and the reverse.
- Read the exempted packages: a wildcard cancels the rule.
- **A security fix must not wait.** Dependabot's cooldown leaves security updates
  out, but the settings of npm, pnpm, Yarn, Bun and uv can hold back an urgent
  patch: say so, and name the exemption for that one package, never `*`.
- Cargo, Go, Composer and Bundler: rely on the bot. Do not invent a setting.
- With the online check, a locked version younger than the rule is a question
  ("why this one, now?"), not a flaw. A malicious package is a confirmed incident:
  the machines and CI jobs that installed it, and the secrets they held, count as
  exposed.

## Secrets

- Search the whole Git history, not only the current files: a deleted secret is
  still published. Look also in CI logs committed as files, notebooks, database
  dumps, `.env` copies and container layers.
- For each one: type, file, line, commit, and whether the repository is or was
  public if you can tell. Whether it still works is unknown: say so.
- Order of the fix: revoke or rotate, read the provider's audit log for use
  since the commit date, move the value to a secret store, then add a
  pre-commit and CI scan. Rewriting history is optional and last: it breaks
  every clone and pull request, and forks and caches keep the value.
- **Files listed by name** (`.env`, keys, Terraform state, dumps), present or
  deleted: check that they hold a real value before reporting, without printing
  it. A shallow clone hides the old commits: say it, and give
  `git fetch --unshallow` for the user to run.
- Placeholders and test values are not findings. Say why you ruled them out only
  if a scanner flagged them.

## GitHub Actions

For each workflow, answer three questions: who can trigger it, whose code or
text does it run, and what does the job hold (token rights, secrets, OIDC,
self-hosted runner)? A finding needs an outsider on the first two and something
valuable on the third.

- **Fork code with privileges**: `pull_request_target` or `workflow_run` that
  checks out the pull request, then installs, builds or tests it. `npm install`
  is enough: it runs the fork's scripts. Splitting the job or using
  `pull_request` without secrets is the fix.

  Two GitHub protections can stop this today, so check them before rating
  (checked 2026-12-24, [GitHub documentation](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)):
  recent `actions/checkout` versions refuse a fork's code under this trigger
  (v4 since [v4.4.0](https://github.com/actions/checkout/releases/tag/v4.4.0))
  unless `allow-unsafe-pr-checkout` is set, and a default policy blocks the
  trigger in public repositories. Neither covers `git fetch`,
  `gh pr checkout` or a downloaded artifact, and a checkout pinned to an older
  commit has no such check. If the file would run the fork's code, report it as
  confirmed and name the setting that may be blocking it: a setting someone can
  switch off is not a fix. If the checkout version itself refuses, make it a
  hypothesis.

- **Text pasted into a script**: `${{ github.event.*.title }}`, a body, a branch
  name or a commit message inside `run:` or `github-script`. Pass it through
  `env:` and quote the variable.
- **Artifacts and caches** written by an untrusted run and used by a privileged
  one.
- **Comment, label and bot gates** that anyone can satisfy, or that are checked
  before a later push.
- **An AI agent step** that reads issues, comments or diffs while the job holds a
  write token or secrets: see [ai-agents.md](ai-agents.md).
- **Actions by tag or branch**: a tag can be moved. A finding when a third-party
  action runs in a job with secrets or write rights; otherwise hardening. A full
  commit SHA is pinned.
- **Token rights**: no `permissions:` block means the repository default, which
  the files do not show. Hardening, unless a path above uses the extra right.
- **Self-hosted runner** on a repository that accepts outside pull requests.

## Other CI systems

Ask the same three questions. GitLab: protected variables and branches, merge
request pipelines from forks, remote `include:`. Jenkins: who can edit the
pipeline script. Azure Pipelines: builds of forks that receive secrets.
CircleCI: "pass secrets to builds from forked pull requests". No scanner used here
reads these files, so read each one the scan lists. All: secrets echoed in logs, shared runners that keep state.

## Releases and repository settings

- Can any branch publish? Prefer short-lived identity (OIDC, trusted publishing)
  over a stored token, with the cloud trust policy limited to one repository and
  one protected branch or environment.
- Branch protection, required reviews, default token rights and secret scanning
  live in GitHub settings, not in the files. With `gh` already signed in and
  the user's agreement, read them with `gh api` GET calls. Otherwise list them
  as not visible.
