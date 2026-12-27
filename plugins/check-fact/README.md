# Check Fact

Tells you whether a claim holds, how solid the evidence is and where to read it,
for anyone who needs a checkable answer rather than a confident one.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `check-fact-v*`

## Skills

| Skill                                    | What it does                                                                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [check-fact](skills/check-fact/SKILL.md) | Fact-checks a claim, quote, figure, article or citation: verdict, one explained score out of 100, independent sources counted and linked, retracted papers caught |

## Prerequisites

- **Web access** (search and page reading) in your agent. Without it the skill says
  so and gives no verdict.
- **Optional**: [Node.js](https://nodejs.org) 18+ for `scripts/check-doi.mjs`, which
  has no dependency. Without it, the agent reads the same public record by hand.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install check-fact@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/check-fact/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/check-fact/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill check-fact -g
```

claude.ai: download `check-fact.zip` from the latest `check-fact-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update check-fact@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/check-fact is it true that our attention span is now shorter than a goldfish's?
```

- Splits the text into checkable claims; opinions and predictions get no verdict.
- Opens the original sources and counts independent origins, not the sites that
  repeat them, then searches for contrary evidence.
- Weighs each origin from 0 to 4 (official records and systematic reviews first,
  then studies, news, and blogs last;
  [list](skills/check-fact/references/source-weights.md)), then applies an 80/20
  rule: 80% support or more validates the claim, 20% or less refuses it, between
  the two it is disputed. A mere association never proves a cause. The text of a law or an official record outweighs any
  number of articles.
- Gives a verdict and one score out of 100 (authority, independent origins,
  agreement, directness), with the sum shown. The score is a transparent rubric,
  not a statistical probability.
- Looks up cited DOIs in [Crossref](https://www.crossref.org) and
  [OpenAlex](https://openalex.org): real paper, right paper, retracted or not. Only
  the DOI is sent.
- Read-only: it proposes corrections and edits a document only when you ask.
- Educational: not medical, legal or financial advice. Paywalled sources can limit
  the result, and it says so.

## License

[MIT](LICENSE)
