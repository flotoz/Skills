# Contributing

## Onboarding

Prerequisites: Git, Node.js 26 (version in [.nvmrc](.nvmrc), e.g. `nvm use`) and [mise](https://mise.jdx.dev/getting-started.html), which installs the security scanners and the linters.

```bash
git clone https://github.com/flotoz/Skills.git && cd Skills
npm run onboard
```

`npm run onboard` is safe to re-run. It:

1. checks Node.js against `.nvmrc`;
2. installs the tooling at the exact versions of `package-lock.json`, Claude Code CLI included, and links `.claude` → `.agents` ([link-agents.mjs](scripts/link-agents.mjs));
3. installs the security scanners and linters at the versions of [mise.toml](mise.toml), checksums in `mise.lock`;
4. installs the Git hooks with [lefthook](https://lefthook.dev) and proves the `commit-msg` hook rejects a bad message;
5. runs `npm run verify`, including `claude plugin validate`.

The Claude Code CLI is a devDependency like the rest of the tooling: `npm ci` installs the pinned version locally, nothing global.

Hooks, defined in [lefthook.yml](lefthook.yml):

| Hook         | Runs                                                                                                                                                                                          | Blocks the commit when                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `pre-commit` | Prettier + markdownlint on staged files (fixes restaged), then `npm run verify:rules`, the linter of each staged language, then the scans of [Security](#security) that the staged files need | a file is badly formatted, a repository rule is broken, or a linter or a scan finds something |
| `commit-msg` | `commitlint`                                                                                                                                                                                  | the message is not a Conventional Commit                                                      |

Never bypass them with `--no-verify`: CI runs the same checks.

The hooks work on Windows, macOS and Linux, and CI runs them on the three. Keep
it so: a command in `lefthook.yml` calls one program or a Node script, and shell
scripts stay compatible with the Bash 3.2 of macOS.

## Agent configuration — `.agents/`, never `.claude/`

`.agents/` is committed and shared by every agent: repository skills in `.agents/skills/`, subagents in `.agents/agents/`. `.claude` is a git-ignored link to it, so Claude Code reads the same files. Never create files under `.claude/`; if it already exists as a real folder, move what you need into `.agents/`, delete it and run `npm run setup` again. Agent rules: [AGENTS.md](AGENTS.md).

## Commit messages — Conventional Commits

```text
<type>(<optional scope>): <imperative summary, lowercase>

<optional body: why, not what>
```

| Type       | Use for                                           |
| ---------- | ------------------------------------------------- |
| `feat`     | new skill, plugin or skill behaviour              |
| `fix`      | wrong behaviour, broken install, invalid manifest |
| `docs`     | README, guides, comments only                     |
| `test`     | evals, fixtures, mock servers                     |
| `refactor` | restructuring without behaviour change            |
| `chore`    | tooling, dependencies, configuration              |
| `ci`       | GitHub Actions                                    |

Scope = the skill or plugin name, e.g. `feat(coach-my-finances): add fact-check step`.
Breaking change (renamed skill, removed plugin): add `!` after the type and a
`BREAKING CHANGE:` footer.

## Commands

| Command                                        | What it does                                                                                                                                                         |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify:rules`                         | Repository rules ([check-repo.mjs](scripts/check-repo.mjs)) + skill structure ([validate_skill.js](.agents/skills/create-or-update-skill/scripts/validate_skill.js)) |
| `npm run verify:docs`                          | markdownlint + Prettier check                                                                                                                                        |
| `npm run fix:docs`                             | Fix formatting                                                                                                                                                       |
| `npm run verify:plugins`                       | Official `claude plugin validate` on the marketplace and each plugin (local CLI from devDependencies)                                                                |
| `npm run verify:security`                      | Every scan of [Security](#security)                                                                                                                                  |
| `npm run verify`                               | Everything CI runs                                                                                                                                                   |
| `node scripts/release-plugins.mjs --dry-run`   | Prints the releases the next merge to `main` would publish                                                                                                           |
| `npm run build:skills`                         | Compiles `dist/<plugin>/<skill>.zip` (claude.ai bundles)                                                                                                             |
| `bash scripts/test-installers.sh --remote`     | Tests `install.sh` and the plugin installers in throwaway homes; `BASH_UNDER_TEST=/bin/bash` runs them with macOS bash 3.2                                           |
| `powershell -File scripts/test-installers.ps1` | Same for `install.ps1` (Windows PowerShell 5.1, or `pwsh` for PowerShell 7)                                                                                          |

## Rules enforced by `npm run verify:rules`

- Every `plugins/<plugin>/` is listed in [marketplace.json](.claude-plugin/marketplace.json) and its `plugin.json` name equals the entry name.
- Each `SKILL.md` (plugins and `.agents/skills/`): valid YAML frontmatter, only the allowed keys, `name` = folder name (lowercase-hyphen, ≤ 64 chars, no `claude`/`anthropic`), description ≤ 1024 chars with a "Use when / Use whenever / Use for" clause, explicit invocation booleans, ≤ 200 lines.
- Shipped skills link nothing outside their own folder.
- Each plugin has `evals/test_cases.md` with at least 3 cases.
- Each plugin is isolated: its own `README.md` (listing its skills), `LICENSE` (MIT, `plugin.json` license `MIT`), `install.sh` and `install.ps1`.
- Each skill appears in the README catalog.
- Every `plugin.json` has an `x.y.z` version.
- Every relative Markdown link resolves.

How to write a skill: [docs/skill-authoring-guide.md](docs/skill-authoring-guide.md).

## Skills and plugins

Agents working here use two repository skills from `.agents/skills/`, never
shipped to users:

- [create-or-update-skill](.agents/skills/create-or-update-skill/SKILL.md) for
  every skill created, renamed, changed or reviewed;
- [create-or-update-plugin](.agents/skills/create-or-update-plugin/SKILL.md)
  for every plugin created, changed, renamed or removed (marketplace entry,
  README catalog and `## Plugins` table, installers).

A plugin is the unit users install and the unit that gets released. Renaming
or removing one is a breaking change: `!` after the type and a
`BREAKING CHANGE:` footer saying what users must do.

## Pull requests

1. Branch from `main` (`feat/<skill>`, `fix/<topic>`, `docs/<topic>`).
2. `npm run verify` and `npm run build:skills` pass.
3. Run the plugin's evals when behaviour changes: the cases of its
   `evals/test_cases.md` with a fresh agent, and its unit tests
   (`node --test plugins/<plugin>/evals/*.test.mjs`; for `create-video`,
   `plugins/create-video/evals/scripts/*.test.mjs` after `npm ci` in its
   `scripts/` folder).
4. Squash-merge with a Conventional Commit title: its type sets the version
   bump of every plugin whose skills the PR changes.

## Releases

Never edit versions or `CHANGELOG.md` by hand. On every merge to `main`, the
[release workflow](.github/workflows/release.yml) runs
[release-plugins.mjs](scripts/release-plugins.mjs): each plugin with a commit
touching `plugins/<plugin>/skills/` since its last tag is released at once,
with no release PR (`!` → major, `feat` → minor, anything else → patch). It
commits the new `plugin.json` version and `CHANGELOG.md` to `main`, tags
`<plugin>-v<version>`, publishes the GitHub Release and attaches the skill zips
built by `npm run build:skills`. A plugin whose current version has no tag yet
is released at that version. A change only outside `skills/` (README,
`plugin.json` metadata, `.mcp.json`, installers) publishes no release.
`node scripts/release-plugins.mjs --dry-run` prints what the next run would
publish.

## Security

Never commit secrets, tokens, account identifiers or real personal or
financial data, fixtures included. Report vulnerabilities privately as
described in [SECURITY.md](SECURITY.md), never in a public issue.

| Command                   | Finds                                                                                                                                                                           | In the `pre-commit` hook                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `npm run audit:npm`       | npm advisories, and packages whose registry signature is wrong                                                                                                                  | when a `package.json` or its lock changes |
| `npm run audit:trivy`     | CVEs in every lock file, those of illustrate-it included ([trivy.yaml](trivy.yaml))                                                                                             | when a lock file changes                  |
| `npm run audit:secrets`   | secrets in the Git history (betterleaks)                                                                                                                                        | always, on the staged changes             |
| `npm run audit:workflows` | unsafe GitHub Actions: actions not pinned by hash, broad permissions, injections (zizmor); with `GH_TOKEN`, also actions with an advisory                                       | when a file of `.github/` changes         |
| `npm run audit:skills`    | a skill that uses the network, reads credentials, hides text, runs text as code or fetches a package, in a place nobody reviewed; CVEs of the packages that skill scripts fetch | when a skill changes                      |

When `audit:skills` stops you, read the code it names. If the behaviour is right,
add the place and the reason to
[skill-behaviour.json](scripts/skill-behaviour.json); the reviewer sees both in
the same diff.

`npm run verify:lint` checks every language of the repository: JavaScript
(oxlint), shell (ShellCheck), Python (Ruff), PowerShell (its parser, and
PSScriptAnalyzer when installed, always in CI) and GitHub Actions (jactionlint).

CI runs all of them on every pull request, on `main` and every Monday, because
vulnerabilities are published without any commit here.
[Dependabot](.github/dependabot.yml) proposes the updates of actions and npm
packages, seven days after their release. Update the scanners by hand: change
[mise.toml](mise.toml), then
`mise lock --platform linux-x64,macos-x64,macos-arm64,windows-x64`.

Fix a finding by updating the package, with `overrides` in `package.json` when
it is a transitive one. If no fix exists and the code is not reachable, ignore
that single identifier, with the reason and a date to check it again.
