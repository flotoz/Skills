# Skills

Curated agent skills for Claude Code, Codex, Cursor and other agents, packaged
as a Claude Code plugin marketplace and released as versioned bundles.

[![Verify skills](https://github.com/flotoz/Skills/actions/workflows/verify.yml/badge.svg)](https://github.com/flotoz/Skills/actions/workflows/verify.yml)
[![Release skills](https://github.com/flotoz/Skills/actions/workflows/release.yml/badge.svg)](https://github.com/flotoz/Skills/actions/workflows/release.yml)

## Quick start

In Claude Code, with `create-pr` as the example:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install create-pr@flotoz-skills
```

Then ask in your own words, or type `/<skill>`. Codex, Cursor and the others:
see [Install](#install).

## Catalog

| Skill                                                                                            | Plugin                                                         | What it does                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [coach-my-finances](plugins/finary-coach/skills/coach-my-finances/SKILL.md)                      | [`finary-coach`](plugins/finary-coach/README.md)               | Checks your savings, budget, PEA/CTO, exposure and fees from live Finary data, or compares brokers without it.                                                                                                                                                                                                  |
| [illustrate-it](plugins/illustrate-it/skills/illustrate-it/SKILL.md)                             | [`illustrate-it`](plugins/illustrate-it/README.md)             | Draws one accessible diagram, chart, 3D scene or screen recording from your real code, docs or data.                                                                                                                                                                                                            |
| [audit-agent-readiness](plugins/agent-readiness/skills/audit-agent-readiness/SKILL.md)           | [`agent-readiness`](plugins/agent-readiness/README.md)         | Scores how well a repository guides and checks coding agents, with `file:line` evidence and ranked fixes.                                                                                                                                                                                                       |
| [create-pr](plugins/create-pr/skills/create-pr/SKILL.md)                                         | [`create-pr`](plugins/create-pr/README.md)                     | Opens a GitHub PR with a Ship/Show/Ask badge and four risk scores read from the diff. Manual only.                                                                                                                                                                                                              |
| [create-presentation](plugins/create-presentation/skills/create-presentation/SKILL.md)           | [`create-presentation`](plugins/create-presentation/README.md) | Builds a timed, sourced HTML talk deck with speaker notes; optional PDF and PPTX export.                                                                                                                                                                                                                        |
| [create-video](plugins/create-video/skills/create-video/SKILL.md)                                | [`create-video`](plugins/create-video/README.md)               | Makes explainers, promos and 3D clips, or edits your footage, with a preview before the full render.                                                                                                                                                                                                            |
| [audit-security](plugins/security-audit/skills/audit-security/SKILL.md)                          | [`security-audit`](plugins/security-audit/README.md)           | Audits your own code read-only, with or without Git: flaws, CVEs, release age, secrets, CI, cloud, AI agents.                                                                                                                                                                                                   |
| [declare-optimize-french-lmnp](plugins/french-lmnp/skills/declare-optimize-french-lmnp/SKILL.md) | [`french-lmnp`](plugins/french-lmnp/README.md)                 | French furnished rental (LMNP/LMP) tax advisor: applies dated official rules for the income year asked, checks the open year again online, runs deterministic Micro-BIC vs Régime Réel (+ resale) simulations, prepares the boxes of the return, audits SIRET/CFE/lease compliance, and challenges assumptions. |
| [check-fact](plugins/check-fact/skills/check-fact/SKILL.md)                                      | [`check-fact`](plugins/check-fact/README.md)                   | Fact-checks a claim, quote, figure, article or citation: verdict, one explained score out of 100, independent sources counted and linked, and a DOI check for retracted papers.                                                                                                                                 |
| [grill-idea](plugins/grill-idea/skills/grill-idea/SKILL.md)                                      | [`grill-idea`](plugins/grill-idea/README.md)                   | Grills an idea for an app, game, product or business: finds what could kill it, asks hard questions, then writes a sourced market study (relevance, market, competitors, platform costs, price, free launch, break-even) with a go/no-go verdict.                                                               |

## Plugins

| Plugin                                                         | Latest release                                                                                                                                                                                           | Install or update to the latest version (any agent)                                                              |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [`finary-coach`](plugins/finary-coach/README.md)               | [![finary-coach](https://img.shields.io/github/v/release/flotoz/Skills?filter=finary-coach-v*&label=finary-coach)](https://github.com/flotoz/Skills/releases?q=finary-coach)                             | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/finary-coach/install.sh \| bash`        |
| [`illustrate-it`](plugins/illustrate-it/README.md)             | [![illustrate-it](https://img.shields.io/github/v/release/flotoz/Skills?filter=illustrate-it-v*&label=illustrate-it)](https://github.com/flotoz/Skills/releases?q=illustrate-it)                         | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/illustrate-it/install.sh \| bash`       |
| [`agent-readiness`](plugins/agent-readiness/README.md)         | [![agent-readiness](https://img.shields.io/github/v/release/flotoz/Skills?filter=agent-readiness-v*&label=agent-readiness)](https://github.com/flotoz/Skills/releases?q=agent-readiness)                 | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/agent-readiness/install.sh \| bash`     |
| [`create-pr`](plugins/create-pr/README.md)                     | [![create-pr](https://img.shields.io/github/v/release/flotoz/Skills?filter=create-pr-v*&label=create-pr)](https://github.com/flotoz/Skills/releases?q=create-pr)                                         | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-pr/install.sh \| bash`           |
| [`create-presentation`](plugins/create-presentation/README.md) | [![create-presentation](https://img.shields.io/github/v/release/flotoz/Skills?filter=create-presentation-v*&label=create-presentation)](https://github.com/flotoz/Skills/releases?q=create-presentation) | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-presentation/install.sh \| bash` |
| [`create-video`](plugins/create-video/README.md)               | [![create-video](https://img.shields.io/github/v/release/flotoz/Skills?filter=create-video-v*&label=create-video)](https://github.com/flotoz/Skills/releases?q=create-video)                             | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-video/install.sh \| bash`        |
| [`security-audit`](plugins/security-audit/README.md)           | [![security-audit](https://img.shields.io/github/v/release/flotoz/Skills?filter=security-audit-v*&label=security-audit)](https://github.com/flotoz/Skills/releases?q=security-audit)                     | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/security-audit/install.sh \| bash`      |
| [`french-lmnp`](plugins/french-lmnp/README.md)                 | [![french-lmnp](https://img.shields.io/github/v/release/flotoz/Skills?filter=french-lmnp-v*&label=french-lmnp)](https://github.com/flotoz/Skills/releases?q=french-lmnp)                                 | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/french-lmnp/install.sh \| bash`         |
| [`check-fact`](plugins/check-fact/README.md)                   | [![check-fact](https://img.shields.io/github/v/release/flotoz/Skills?filter=check-fact-v*&label=check-fact)](https://github.com/flotoz/Skills/releases?q=check-fact)                                     | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/check-fact/install.sh \| bash`          |
| [`grill-idea`](plugins/grill-idea/README.md)                   | [![grill-idea](https://img.shields.io/github/v/release/flotoz/Skills?filter=grill-idea-v*&label=grill-idea)](https://github.com/flotoz/Skills/releases?q=grill-idea)                                     | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/grill-idea/install.sh \| bash`          |

`main` always carries the latest release of every plugin's skills: a merge
that changes a skill publishes its release at once. So the commands below
install the latest version, and re-running them updates it. To pin a version,
pass the release tag: `--ref finary-coach-v1.0.0` to the install scripts.

## Install

Replace `<plugin>` and `<skill>` with a row of the catalog. Each plugin README
also gives its own install commands, prerequisites and license.

### Option 1 — Claude Code plugin (recommended)

Also declares the MCP servers a plugin needs (e.g. Finary for `finary-coach`).

```bash
claude plugin marketplace add flotoz/Skills
```

```bash
claude plugin install <plugin>@flotoz-skills
```

| Action    | Command                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| Update    | `claude plugin marketplace update flotoz-skills`, then `claude plugin update <plugin>@flotoz-skills` and restart |
| Uninstall | `claude plugin marketplace remove flotoz-skills` (removes its plugins too)                                       |

### Option 2 — Any agent with `npx skills`

Claude Code, Codex, Cursor and the other agents
[vercel-labs/skills](https://github.com/vercel-labs/skills) supports:

```bash
npx skills add flotoz/Skills --skill <skill> -g
```

Update with `npx skills update`, remove with `npx skills remove <skill>`.

### Option 3 — Install script (no Node.js)

Installs every skill, no option needed. Re-run to update.

macOS / Linux / Git Bash:

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/install.ps1 | iex
```

It copies the skills into `~/.agents/skills`, read by Codex and the other
agents using the `.agents` folder, and into `~/.claude/skills` when Claude
Code is detected (`~/.claude` exists or `claude` is on the PATH). Each
plugin also has its own installer, which installs only that plugin's skills:
`curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/finary-coach/install.sh | bash`.

#### Advanced options

Not needed for a normal install. Pass them after `bash -s --` (or as
PowerShell parameters); `--help` lists them.

| Option                               | PowerShell           | Effect                                                |
| ------------------------------------ | -------------------- | ----------------------------------------------------- |
| `--skill <name>` / `--plugin <name>` | `-Skill` / `-Plugin` | Install only these skills or plugins (repeatable)     |
| `--agent <target>` (comma-separated) | `-Agent`             | Pick the targets yourself (see below); default `auto` |
| `--project`                          | `-Project`           | Install into the current folder instead of home       |
| `--ref <branch or tag>`              | `-Ref`               | Install a given version, e.g. `finary-coach-v1.0.0`   |
| `--list`                             | `-List`              | List the skills and exit                              |

| `--agent`         | Global folder      | Project folder (`--project`) |
| ----------------- | ------------------ | ---------------------------- |
| `agents`, `codex` | `~/.agents/skills` | `.agents/skills`             |
| `claude`          | `~/.claude/skills` | `.claude/skills`             |
| `cursor`          | `~/.cursor/skills` | `.agents/skills`             |

`auto` (the default) is `agents`, plus `claude` when Claude Code is detected;
`all` is `agents`, `claude` and `cursor`.

Options 2 and 3 install skills only, not MCP servers: connect them yourself
(see each skill's `references/connect-*.md`).

### Option 4 — claude.ai / Claude API (not tested)

Download `<skill>.zip` from the plugin's latest
[GitHub Release](https://github.com/flotoz/Skills/releases) and upload it in
the claude.ai Skills settings. The zip keeps only the frontmatter keys claude.ai
accepts.

## Use

One example per skill. Each plugin README says what happens next, the
prerequisites and the limits.

### coach-my-finances

```text
/coach-my-finances Est-ce que mon épargne est bien répartie pour mes 35 ans ?
```

Read-only: it cannot place orders or move money. Educational analysis, not regulated investment advice. Personal check-ups need [Finary connected](plugins/finary-coach/skills/coach-my-finances/references/connect-finary-mcp.md).
More: [finary-coach](plugins/finary-coach/README.md#use).

### illustrate-it

```text
/illustrate-it how does the job worker retry a failed job?
```

Reads the code behind the question and never invents a box or a value.
More: [illustrate-it](plugins/illustrate-it/README.md#use).

### audit-agent-readiness

```text
/audit-agent-readiness audit this repository and score our AGENTS.md and skills
```

Changes no file. The score measures conventions, not the quality of your tests.
More: [agent-readiness](plugins/agent-readiness/README.md#use).

### create-pr

```text
/create-pr open an Ask PR for the new quote validation rule
```

Runs only when you type it. Merging always needs your confirmation.
More: [create-pr](plugins/create-pr/README.md#use).

### create-presentation

```text
/create-presentation Prepare a 20-minute talk on Conway's Law for engineers
```

Writes the deck in `~/talks/`, outside any repository.
More: [create-presentation](plugins/create-presentation/README.md#use).

### create-video

```text
/create-video Explain this subject in a 45-second TikTok, with sources
```

Shows a preview before the full render, and asks before any paid API.
More: [create-video](plugins/create-video/README.md#use).

### audit-security

```text
/audit-security Fais un audit de sécurité complet de ce dépôt
```

Only for systems you own. It never runs the audited code or prints a secret, and does not replace a penetration test.
More: [security-audit](plugins/security-audit/README.md#use).

### declare-optimize-french-lmnp

```text
/declare-optimize-french-lmnp Pour l'année fiscale 2026, studio meublé longue durée (loyers 11 400 €/an, charges 3 800 €, achat 160 000 €, TMI 30 %) : Micro-BIC ou régime réel ?
```

Locks the target French tax year `N`, fact-checks volatile thresholds, social
contribution rates, and finance-law changes live on official French sources
(`impots.gouv.fr`, `bofip.impots.gouv.fr`, `legifrance.gouv.fr`,
`service-public.fr`, `urssaf.fr`), then runs a zero-dependency Node.js
simulator comparing Micro-BIC vs Régime Réel (CGI art. 39 C amortization and
resale capital-gains reintegration). Audits LMNP vs LMP status, SIRET (INPI
Guichet Unique), CFE (`1447-C-SD`), `2031`/`2033` + `2042 C PRO`, furniture
decree `2015-981`, and challenges risky assumptions. Prepares the return: boxes of
that income year and amounts, for LMNP and LMP.

> Read-only: never files returns or logs into tax portals. Educational
> preparation, not regulated tax or accounting advice.

### check-fact

```text
/check-fact is it true that our attention span is now shorter than a goldfish's?
```

Opens the original sources, counts independent origins instead of the sites that
repeat them, searches for contrary evidence, and checks cited DOIs for
retractions. Read-only.

More: [check-fact](plugins/check-fact/README.md#use).

### grill-idea

```text
/grill-idea a plush toy with built-in AI that answers a 5-year-old's questions offline
```

Searches for what could kill the idea, asks at most five questions with a
recommended answer for each, then writes one study: market size, competitors,
costs, price, launch, break-even over three scenarios, verdict and next tests.
Narrows a vague idea first, and compares up to five ideas with the same criteria.

More: [grill-idea](plugins/grill-idea/README.md#use).

## Releases

Versioning is automatic from [Conventional Commits](https://www.conventionalcommits.org):

```text
merge to main ─▶ every plugin whose skills/ changed is released at once
                 (! → major, feat → minor, else patch, CHANGELOG.md)
               ─▶ tag <plugin>-v<version> + GitHub Release
                  + dist/<plugin>/<skill>.zip attached (claude.ai bundle)
```

A change only outside `skills/` publishes no release. Each plugin keeps its
history in `plugins/<plugin>/CHANGELOG.md`; every version is on the
[releases page](https://github.com/flotoz/Skills/releases). Build the bundles
locally with `npm run build:skills`, preview the next release with
`node scripts/release-plugins.mjs --dry-run`.

## Repository structure

```text
.
├── AGENTS.md                         # rules for agents working here
├── CONTRIBUTING.md, SECURITY.md      # how to contribute, how to report a vulnerability
├── .agents/                          # agent config, single source of truth (.claude links here)
│   ├── skills/create-or-update-skill/   # how to write a skill + validate_skill.js
│   ├── skills/create-or-update-plugin/  # how to create or change a plugin
│   └── agents/create-or-update-skill.md
├── .claude-plugin/marketplace.json   # plugin catalog (marketplace "flotoz-skills")
├── plugins/
│   ├── finary-coach/
│   │   ├── .claude-plugin/plugin.json  # name, version (bumped by releases)
│   │   ├── .mcp.json                   # Finary MCP server
│   │   ├── README.md, LICENSE          # plugin doc, MIT license
│   │   ├── CHANGELOG.md                # written by releases, never by hand
│   │   ├── install.sh / install.ps1    # installs this plugin only
│   │   ├── skills/coach-my-finances/   # installed: SKILL.md, references/
│   │   └── evals/                      # test cases, mock MCP, fixtures
│   ├── illustrate-it/                  # same layout; skill ships linters in scripts/
│   ├── agent-readiness/                # same layout; skill ships audit script in scripts/
│   ├── create-pr/                      # manual-only; Ship/Show/Ask + zero-dep debt_score.py
│   ├── create-presentation/            # HTML talk decks + optional export_deck.py (PDF/PPTX)
│   ├── create-video/                   # video router (HTML/3D/CLI/GenAI) + plan validator & renderer
│   ├── security-audit/                 # read-only security audit; evals generate synthetic vulnerable repos
│   ├── french-lmnp/                    # French LMNP/LMP tax advisor: rules per income year + simulator
│   ├── check-fact/                     # web fact-check; skill ships a DOI retraction check in scripts/
│   └── grill-idea/                     # idea grilling + market study; skill ships business-case and scoring scripts
├── scripts/
│   ├── onboard.mjs                     # first setup (npm run onboard)
│   ├── check-repo.mjs                  # repository rules (npm run verify:rules)
│   ├── audit-skills.mjs, skill-behaviour.json # reviewed behaviour of skill scripts (npm run audit:skills)
│   ├── lint-files.mjs / lint-powershell.ps1 # linters without a recursive mode
│   ├── validate-plugins.mjs            # claude plugin validate (npm run verify:plugins)
│   ├── link-agents.mjs                 # links .claude → .agents (npm run setup)
│   ├── build-skills.mjs                # compiles dist/<plugin>/<skill>.zip
│   ├── test-installers.sh / .ps1       # installer tests (CI on Linux, macOS, Windows)
│   └── release-plugins.mjs             # versions and publishes changed plugins
├── docs/skill-authoring-guide.md
├── lefthook.yml                      # Git hooks (formatting, rules, commit messages)
├── mise.toml, mise.lock              # pinned scanners and linters
├── ruff.toml, trivy.yaml, .oxlintrc.json # their settings
├── install.sh / install.ps1            # installers without Node.js
└── .github/workflows/                  # verify.yml (PRs), release.yml (main)
```

## Contributing

Agents follow [AGENTS.md](AGENTS.md). See [CONTRIBUTING.md](CONTRIBUTING.md): `npm run onboard` checks Node.js, installs
the tooling, the Git hooks (formatting, repository rules, Conventional Commits)
and the Claude Code CLI. Agents add skills with `/create-or-update-skill` and plugins with
`/create-or-update-plugin` (repository skills in `.agents/skills/`), or you
work by hand following
[docs/skill-authoring-guide.md](docs/skill-authoring-guide.md).

## Security

Report vulnerabilities privately, never in a public issue: see
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
