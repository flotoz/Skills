# Skills

Curated agent skills for Claude Code, Codex, Cursor and other agents, packaged
as a Claude Code plugin marketplace and released as versioned bundles.

[![Verify skills](https://github.com/flotoz/Skills/actions/workflows/verify.yml/badge.svg)](https://github.com/flotoz/Skills/actions/workflows/verify.yml)
[![Release skills](https://github.com/flotoz/Skills/actions/workflows/release.yml/badge.svg)](https://github.com/flotoz/Skills/actions/workflows/release.yml)

## Catalog

| Skill                                                                                  | Plugin                                                         | What it does                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [coach-my-finances](plugins/finary-coach/skills/coach-my-finances/SKILL.md)            | [`finary-coach`](plugins/finary-coach/README.md)               | Personal finance coach (live Finary MCP check-ups: safety cushion, 50/30/20 budget, PEA vs CTO, exposure, fees, crypto) and fact-checked broker/wrapper/DCA comparisons without Finary.                                                                                                              |
| [illustrate-it](plugins/illustrate-it/skills/illustrate-it/SKILL.md)                   | [`illustrate-it`](plugins/illustrate-it/README.md)             | One verified, accessible illustration per question: workflow, mechanism, anatomy, layout, exchange, lifecycle or chart, in Mermaid or SVG. Every box maps to real code or data; contrast linted on light and dark themes.                                                                            |
| [audit-agent-readiness](plugins/agent-readiness/skills/audit-agent-readiness/SKILL.md) | [`agent-readiness`](plugins/agent-readiness/README.md)         | Audits repository readiness for AI coding agents across `.agents/`, `AGENTS.md`, `SKILL.md` frontmatter and triggers, feedback loops and guardrails, with a deterministic completeness score and prioritized fixes.                                                                                  |
| [review-anything](plugins/review-it/skills/review-anything/SKILL.md)                   | [`review-it`](plugins/review-it/README.md)                     | High-signal, anti-noise review of code, diffs, PRs, docs, specs, plans or topics using target-specific rubrics, `AGENTS.md` compliance, silent-failure hunting and a verification pass that drops false positives.                                                                                   |
| [create-pr](plugins/create-pr/skills/create-pr/SKILL.md)                               | [`create-pr`](plugins/create-pr/README.md)                     | Manual-only workflow to open structured GitHub PRs with Ship/Show/Ask badges, Conventional Commits titles, and four diff-based predicted scores (Impact, Safety, Confidence, Debt). Never merges without confirmation.                                                                               |
| [create-presentation](plugins/create-presentation/skills/create-presentation/SKILL.md) | [`create-presentation`](plugins/create-presentation/README.md) | Builds timed, fact-checked 1920×1080 HTML talk decks outside any git repository (sourced figures, speaker notes, contrast checks) with optional headless-Chrome export to static PDF and presenter PPTX.                                                                                             |
| [create-video](plugins/create-video/skills/create-video/SKILL.md)                      | [`create-video`](plugins/create-video/README.md)               | Routes video creation from scratch or editing of existing footage (HTML/Playwright, HyperFrames, Remotion, Blender CLI 3D, Hunyuan3D, MapAnything, Manim, CLI editors, opt-in GenAI) with viral structure, turnaround sheets, fact-checking, readability and budget gates.                           |
| [audit-security](plugins/security-audit/skills/audit-security/SKILL.md)                | [`security-audit`](plugins/security-audit/README.md)           | Read-only security audit of your own repository, in any language: code (OWASP), known CVEs, secrets in Git history, CI/CD, containers, cloud config, AI agents, MCP servers and the scripts of skills. Each finding is proved with `file:line` and an attack path, then challenged; gaps are listed. |

## Plugins

| Plugin                                                         | Latest release                                                                                                                                                                                           | Install or update to the latest version (any agent)                                                              |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [`finary-coach`](plugins/finary-coach/README.md)               | [![finary-coach](https://img.shields.io/github/v/release/flotoz/Skills?filter=finary-coach-v*&label=finary-coach)](https://github.com/flotoz/Skills/releases?q=finary-coach)                             | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/finary-coach/install.sh \| bash`        |
| [`illustrate-it`](plugins/illustrate-it/README.md)             | [![illustrate-it](https://img.shields.io/github/v/release/flotoz/Skills?filter=illustrate-it-v*&label=illustrate-it)](https://github.com/flotoz/Skills/releases?q=illustrate-it)                         | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/illustrate-it/install.sh \| bash`       |
| [`agent-readiness`](plugins/agent-readiness/README.md)         | [![agent-readiness](https://img.shields.io/github/v/release/flotoz/Skills?filter=agent-readiness-v*&label=agent-readiness)](https://github.com/flotoz/Skills/releases?q=agent-readiness)                 | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/agent-readiness/install.sh \| bash`     |
| [`review-it`](plugins/review-it/README.md)                     | [![review-it](https://img.shields.io/github/v/release/flotoz/Skills?filter=review-it-v*&label=review-it)](https://github.com/flotoz/Skills/releases?q=review-it)                                         | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/review-it/install.sh \| bash`           |
| [`create-pr`](plugins/create-pr/README.md)                     | [![create-pr](https://img.shields.io/github/v/release/flotoz/Skills?filter=create-pr-v*&label=create-pr)](https://github.com/flotoz/Skills/releases?q=create-pr)                                         | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-pr/install.sh \| bash`           |
| [`create-presentation`](plugins/create-presentation/README.md) | [![create-presentation](https://img.shields.io/github/v/release/flotoz/Skills?filter=create-presentation-v*&label=create-presentation)](https://github.com/flotoz/Skills/releases?q=create-presentation) | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-presentation/install.sh \| bash` |
| [`create-video`](plugins/create-video/README.md)               | [![create-video](https://img.shields.io/github/v/release/flotoz/Skills?filter=create-video-v*&label=create-video)](https://github.com/flotoz/Skills/releases?q=create-video)                             | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-video/install.sh \| bash`        |
| [`security-audit`](plugins/security-audit/README.md)           | [![security-audit](https://img.shields.io/github/v/release/flotoz/Skills?filter=security-audit-v*&label=security-audit)](https://github.com/flotoz/Skills/releases?q=security-audit)                     | `curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/security-audit/install.sh \| bash`      |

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

| Action    | Command                                                                    |
| --------- | -------------------------------------------------------------------------- |
| Update    | `claude plugin marketplace update flotoz-skills`                           |
| Uninstall | `claude plugin marketplace remove flotoz-skills` (removes its plugins too) |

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

### coach-my-finances

```text
/coach-my-finances Est-ce que mon épargne est bien répartie pour mes 35 ans ?
```

Full check-up or targeted questions ("suis-je trop exposé aux US ?", "PEA ou
CTO ?"). It checks the Finary connection, asks only what your data cannot tell,
reads your accounts, fact-checks tax rates, then answers with a verdict,
diagrams, a scorecard and at most 3 actions. Connect Finary first:
[connect-finary-mcp.md](plugins/finary-coach/skills/coach-my-finances/references/connect-finary-mcp.md).

> Read-only: it cannot place orders or move money. Educational analysis, not
> regulated investment advice.

### illustrate-it

```text
/illustrate-it how does the job worker retry a failed job?
```

Asks one question only when a doubt would change the picture, reads the code,
docs or data behind the question, picks the kind (workflow, mechanism,
anatomy, layout, exchange, lifecycle, structure, data or chart), then answers
with the illustration, its sources and what it could not verify. It never
invents a box or a value, and it lints contrast and accessibility when Node.js
is available.

### audit-agent-readiness

```text
/audit-agent-readiness audit this repository and score our AGENTS.md and skills
```

Runs a zero-dependency Node.js audit script to score the repository (/100,
levels 0–5) across multi-agent `.agents/` architecture, `AGENTS.md` quality,
`SKILL.md` frontmatter and triggers, feedback loops and security guardrails.
Treats repository files as untrusted data, cites `file:line` evidence for every
finding, and returns a prioritized remediation plan without modifying files.

### review-anything

```text
/review-anything review PR #42 for bugs, silent failures and AGENTS.md compliance
```

Dispatches across 7 specialized rubrics (code/PR, docs/specs,
architecture/plans, security/privacy, prompts/skills, product/UX/comms, and
data/SQL/migrations) in `Review`, `Challenge`, or `Qualify` mode. Checks scoped
`AGENTS.md` rules, hunts silent failures, and runs a verification pass to drop
false positives and style nitpicks. Strictly read-only: never edits files or
posts comments unless you confirm.

### create-pr

```text
/create-pr open an Ask PR for the new quote validation rule
```

Manual-only workflow. Checks `git` and `gh` authentication, refuses to run from
the default branch, scores the diff across **Impact**, **Safety**,
**Confidence** and **Debt** (using a zero-dependency Python script when
available), adds a Ship/Show/Ask badge, and opens the PR via `--body-file`.
PRs opened by automated AI workflows always use `Ask`, and merging always
requires explicit confirmation.

### create-presentation

```text
/create-presentation Prepare a 20-minute talk on Conway's Law for engineers
```

Frames duration, audience and presenter first, proposes 5 title prisms before
writing slides, and builds a self-contained 1920×1080 `slides.html` plus
`facts.md` in `~/talks/<YYYY-MM-DD>-<topic>/` (outside any git repository).
Optionally exports static PDF and presenter PPTX via your local Chrome/Chromium
and `uv` (`python-pptx==1.0.2`), checking timing, sources, contrast and overflow.

### create-video

```text
/create-video Create a 45-second 1080p viral TikTok explaining Amdahl's Law with crisp motion graphics
```

Routes between **creating from scratch**, **editing existing footage**, or
**hybrid** timelines, asking only missing parameters (aspect ratio, `480p–4K`
resolution, `24–60` fps or slow-mo capture, optional viral structure
`Hook → Problem → Solution → Surprise → CTA`, style/film filters, engine and
budget). Covers HTML/Playwright, HyperFrames, Remotion, 3D animation (Blender
CLI `bpy`, Three.js, Hunyuan3D-2, MapAnything), 4/8-direction game-style
turnaround sheets, Manim, and CLI editing (FFmpeg, Auto-Editor, PySceneDetect,
MLT, OpenTimelineIO, Whisper), with fact-checked illustrations, readability
checks, contact-sheet preview gates, and explicit API budget approval.

### audit-security

```text
/audit-security Fais un audit de sécurité complet de ce dépôt
```

Maps the entry points, runs the scanners already installed (betterleaks, Trivy,
zizmor), reads each area by hand, then tries to refute every candidate. Reports
confirmed findings with `file:line`, attack path, severity and fix, keeps
suspicions apart, and lists what was not covered. Also vets a skill or an MCP
server before you install it.

> Read-only and for your own systems: it never runs the audited code, contacts a
> deployed host, or prints a secret. It does not replace a penetration test.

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
│   ├── review-it/                      # same layout; target-specific review rubrics in references/
│   ├── create-pr/                      # manual-only; Ship/Show/Ask + zero-dep debt_score.py
│   ├── create-presentation/            # HTML talk decks + optional export_deck.py (PDF/PPTX)
│   ├── create-video/                   # video router (HTML/3D/CLI/GenAI) + plan validator & renderer
│   └── security-audit/                 # read-only security audit; evals generate synthetic vulnerable repos
├── scripts/
│   ├── onboard.mjs                     # first setup (npm run onboard)
│   ├── check-repo.mjs                  # repository rules (npm run verify:rules)
│   ├── audit-skills.mjs                # reviewed behaviour of skill scripts (npm run audit:skills)
│   ├── lint-files.mjs / lint-powershell.ps1 # linters without a recursive mode
│   ├── validate-plugins.mjs            # claude plugin validate (npm run verify:plugins)
│   ├── link-agents.mjs                 # links .claude → .agents (npm run setup)
│   ├── build-skills.mjs                # compiles dist/<plugin>/<skill>.zip
│   ├── test-installers.sh / .ps1       # installer tests (CI on Linux, macOS, Windows)
│   └── release-plugins.mjs             # versions and publishes changed plugins
├── docs/skill-authoring-guide.md
├── lefthook.yml                      # Git hooks (formatting, rules, commit messages)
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
