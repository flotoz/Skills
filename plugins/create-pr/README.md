# Create PR

Manual-only workflow to open structured GitHub Pull Requests using
Ship / Show / Ask strategy badges, Conventional Commits titles, and four
diff-based predicted scores (**Impact**, **Safety**, **Confidence**, **Debt**).
Includes a zero-dependency Python script (`scripts/debt_score.py`) to compute
the Debt fold from the diff. Never merges a PR without explicit confirmation.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `create-pr-v*`

## Skills

| Skill                                  | What it does                                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [create-pr](skills/create-pr/SKILL.md) | Opens a structured GitHub PR with Ship/Show/Ask badge, four predicted scores from the diff, commit hooks recap and a shareable recap |

## Prerequisites

- [GitHub CLI](https://cli.github.com) (`gh`), authenticated (`gh auth login`),
  and `git`.
- **Optional:** Python 3.10+ (stdlib only, zero packages) to run
  `scripts/debt_score.py`. When absent, the skill scores Debt manually and notes
  it in the fold.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install create-pr@flotoz-skills
```

Any agent, macOS / Linux / Git Bash:

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-pr/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-pr/install.ps1 | iex
```

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill create-pr -g
```

claude.ai: download `create-pr.zip` from the latest `create-pr-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update create-pr@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/create-pr open an Ask PR for the new quote validation rule
/create-pr show strategy for the formatter extraction
```

- Manual-only: the agent never opens or merges a PR implicitly.
- PRs opened on behalf of an automated AI workflow always use `Ask`.
- Merging (`Ship` or `Show`) always requires explicit confirmation from you.

## License

[MIT](LICENSE)
