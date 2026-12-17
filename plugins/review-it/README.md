# Review It

High-signal, anti-noise review of anything you build or decide: code, git
diffs, pull requests, docs, specs, ADRs, architecture plans or open topics.
Routes to a target-specific rubric, checks `AGENTS.md` / `CLAUDE.md`
compliance, hunts silent failures, and runs an explicit verification pass to
drop false positives and nitpicks.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `review-it-v*`

## Skills

| Skill                                              | What it does                                                                                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [review-anything](skills/review-anything/SKILL.md) | Reviews code, diffs, PRs, docs, specs, plans or topics using target-specific rubrics, `AGENTS.md` compliance, silent-failure hunting and a verification pass that filters out noise |

## Prerequisites

None for local files, diffs, docs, plans or pasted text. For GitHub Pull
Requests by number or URL, the [GitHub CLI](https://cli.github.com) (`gh`)
authenticated to the repository lets the skill read the PR diff and metadata.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install review-it@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/review-it/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/review-it/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill review-anything -g
```

claude.ai: download `review-anything.zip` from the latest `review-it-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

## Use

```text
/review-anything review PR #42 for bugs, silent failures and AGENTS.md compliance
/review-anything review docs/auth-spec.md before engineering starts
/review-anything review our plan to split the admin tool into 6 microservices
```

- Dispatches automatically across 7 specialized rubrics (`code-and-pr.md`,
  `docs-and-specs.md`, `topic-and-design.md`, `security-and-privacy.md`,
  `prompts-and-skills.md`, `product-ux-and-comms.md`, `data-and-migrations.md`,
  plus composite primary + secondary pairing) in `Review`, `Challenge`, or
  `Qualify` mode.
- Checks scoped `AGENTS.md` (and `CLAUDE.md`) rules in the touched folders.
- Isolates self-reviews in a **fresh, read-only subagent** (without authoring
  history or rationalizations) to prevent confirmation bias; notes
  same-session review when subagents are unavailable.
- Runs an explicit verification pass with a **0–100 confidence gate** (inspired
  by Anthropic's `code-review` plugin): keeps only findings scoring **≥ 80**,
  drops `< 50` noise, and checks git history, coherence and readability.
- Strictly read-only: never edits files, commits, or posts GitHub review
  comments without explicit confirmation.

## License

[MIT](LICENSE)
