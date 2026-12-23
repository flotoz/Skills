# French LMNP & LMP Tax Advisor

French furnished rental (LMNP/LMP) tax advisor for the income year you ask
about: dated rules for each year from 2020, deterministic Micro-BIC vs Régime
Réel and resale simulations, and a fresh check of the law for the open year.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `french-lmnp-v*`

## Skills

| Skill                                                                        | What it does                                                                                                                                                                           |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [declare-optimize-french-lmnp](skills/declare-optimize-french-lmnp/SKILL.md) | Fact-checks French LMNP/LMP tax rules live for a chosen tax year, runs Micro-BIC vs Régime Réel (+ resale) simulations, audits SIRET/CFE/lease compliance, and challenges assumptions. |

## Prerequisites

- **Web search / fetch tool**: needed for the current year, whose law is read
  again on official pages. Past years work offline from the bundled rules.
- **Node.js 18+** (required for simulations and invoice sorting; the bundled
  scripts have no dependency).

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install french-lmnp@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/french-lmnp/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/french-lmnp/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill declare-optimize-french-lmnp -g
```

claude.ai: download `declare-optimize-french-lmnp.zip` from the latest
`french-lmnp-v*` [release](https://github.com/flotoz/Skills/releases) and upload
it in the Skills settings.

## Use

```text
/declare-optimize-french-lmnp Pour l'année fiscale 2026, j'ai un studio meublé longue durée (loyers 11 400 €/an, charges 3 800 €, achat 160 000 €, TMI 30 %). Micro-BIC ou régime réel ?
```

- Applies the rules of the income year asked, from one file per year (2020 to 2026) where each value has an official source and a check date. A year without
  a file is refused, never guessed.
- Reads the figures of the open year again on official French sources
  (`impots.gouv.fr`, `bofip.impots.gouv.fr`, `legifrance.gouv.fr`,
  `service-public.gouv.fr`, `urssaf.fr`), and shows an act not yet in force as a
  separate scenario.
- Compares Micro-BIC and Régime Réel year by year, with CGI art. 39 C, past
  deficits and depreciation, deductible CSG and the resale capital gain. Says so
  when the gap is too small to name a winner.
- Prepares the return: forms, box numbers of that income year (2020 to 2025) and
  amounts for LMNP and LMP, micro-BIC or réel, with deficits, deferred depreciation,
  the social section and an LMP sale.
- Audits legal obligations (LMNP vs LMP, SIRET via INPI Guichet Unique, CFE
  `1447-C-SD`, forms `2031`/`2033`/`2042 C PRO`, furniture decree `2015-981`).
- Strictly read-only: never files returns, logs into tax portals, or echoes
  sensitive identifiers. Educational preparation, not regulated tax advice.

For a useful answer, give the income year, the rental type, the receipts of the
last three years, all the furnished receipts and other income of the household,
the dates (purchase, first letting, planned sale), the values (price, land share,
works, furniture), the yearly expenses and the tax history of the rental.

### Update the rules

```bash
cd plugins/french-lmnp/skills/declare-optimize-french-lmnp
node scripts/rules.mjs check
node scripts/rules.mjs compare --from 2024 --to 2025
node scripts/rules.mjs forms --year 2025
```

The steps for a new year or a changed law are in the
[law check protocol](skills/declare-optimize-french-lmnp/references/live-legislation-protocol.md).
Script tests, from the repository root:
`node --test plugins/french-lmnp/evals/scripts.test.mjs`.

## License

[MIT](LICENSE)
