# Grill Idea

Helps anyone with an idea for an app, a game, a product or a service decide whether
it deserves their time and money, before they build it.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `grill-idea-v*`

## Skills

| Skill                                    | What it does                                                                                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [grill-idea](skills/grill-idea/SKILL.md) | Finds what could kill an idea, asks hard questions, then writes a sourced market study with a business case, a score out of 100 and a go/no-go verdict |

## Prerequisites

- **Web access** (search and page reading) in your agent. Without it the skill
  challenges the idea and asks its questions, but gives no market figure or score.
- **Recommended**: [Node.js](https://nodejs.org) 20+ for the two scripts
  (`business-case.mjs`, `score-idea.mjs`), which have no dependency and work offline.
  Without it there is no score.

## Compatibility

| Where                        | What works                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| Claude Code                  | Everything; the skill is developed and evaluated there                                         |
| Codex, Cursor, other agents  | Same files, standard skill format, no agent-specific tool needed; not evaluated there yet      |
| claude.ai                    | Release zip, not tested; without files, the study is given in the reply                        |
| Windows, macOS, Linux        | Scripts are plain Node.js; files written by Windows PowerShell 5.1 are read                    |
| No Node.js, or no web access | Still challenges and asks; no score without Node.js, no market figure or score without the web |

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install grill-idea@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/grill-idea/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/grill-idea/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill grill-idea -g
```

claude.ai: download `grill-idea.zip` from the latest `grill-idea-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update grill-idea@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/grill-idea a plush toy with built-in AI that answers a 5-year-old's questions offline
```

- Searches the web first for bans, competitors, free substitutes and technical limits.
- Asks at most five questions per round, each with a recommended answer. Say "use
  your recommendations" to go straight to the study.
- Writes `<idea>-study.md`: idea, relevance, market, competitors, law, costs, price,
  launch and free phase, business case, risks, score, experiments and sources, from
  this [template](skills/grill-idea/assets/study-template.md).
- Computes the marks from observed facts with a script: same facts, same score.
  Unknowns count at their worst and widen the range. The criteria come from published
  research; the weights are a judgement ([details](skills/grill-idea/references/scoring.md)).
- Marks every figure as sourced, estimated or assumed.
- Tells you when an idea is too vague or too wide, and helps you narrow it first.
- Compares 2 to 5 ideas with the same criteria: "which of my three ideas is best?"
- Come back with test results: it updates the study and the verdict.

It contacts nobody and buys nothing. The study is educational, not legal, tax or
investment advice, and a good score does not predict success.

## License

[MIT](LICENSE)
