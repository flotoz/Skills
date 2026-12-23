# French LMNP & LMP Tax Advisor

Live-verified French furnished rental (LMNP/LMP) tax declaration and regime
optimization advisor with deterministic Micro-BIC vs Régime Réel simulations
and official-source fact-checking for the user's chosen tax year.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `french-lmnp-v*`

## Skills

| Skill                                                                        | What it does                                                                                                                                                                           |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [declare-optimize-french-lmnp](skills/declare-optimize-french-lmnp/SKILL.md) | Fact-checks French LMNP/LMP tax rules live for a chosen tax year, runs Micro-BIC vs Régime Réel (+ resale) simulations, audits SIRET/CFE/lease compliance, and challenges assumptions. |

## Prerequisites

- **Web search / fetch tool** (required to verify volatile French tax thresholds,
  rates, and finance-law changes for the target tax year on official sources).
- **Node.js 18+** (optional, recommended to run the bundled zero-dependency
  `scripts/simulate_lmnp.mjs` calculator).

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

- Asks for the target tax year `N` (if missing) and verifies all volatile
  thresholds, rates, social contributions, and amortization rules live on
  official French sources (`impots.gouv.fr`, `bofip.impots.gouv.fr`,
  `legifrance.gouv.fr`, `service-public.fr`, `urssaf.fr`) with dated links.
- Runs the bundled zero-dependency Node.js simulator to compare Micro-BIC,
  Régime Réel (respecting CGI art. 39 C), and resale capital-gains impact.
- Audits legal obligations (LMNP vs LMP, SIRET via INPI Guichet Unique, CFE
  `1447-C-SD`, forms `2031`/`2033`/`2042 C PRO`, furniture decree `2015-981`).
- Strictly read-only: never files returns, logs into tax portals, or echoes
  sensitive identifiers. Educational preparation, not regulated tax advice.

## License

[MIT](LICENSE)
