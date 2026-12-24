# Security Audit

Finds the vulnerabilities an attacker could really use in your own repository,
proves each one, and says what it did not check.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `security-audit-v*`

## Skills

| Skill                                            | What it does                                                                                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| [audit-security](skills/audit-security/SKILL.md) | Read-only audit of code, dependencies, secrets and Git history, CI/CD, containers and cloud config, AI agents, MCP servers and skills. |

## Prerequisites

None. The audit is deeper when these scanners are already installed; it never
installs them, and says what is lost without them:
[betterleaks](https://github.com/betterleaks/betterleaks) (secrets),
[Trivy](https://trivy.dev/) (known vulnerabilities, misconfiguration),
[zizmor](https://docs.zizmor.sh/) (GitHub Actions).

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install security-audit@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/security-audit/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/security-audit/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill audit-security -g
```

claude.ai: download `audit-security.zip` from the latest `security-audit-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

## Use

```text
/audit-security Fais un audit de sécurité complet de ce dépôt
```

- Maps who can send input and through which entry points, runs the scanners you
  already have, then reads each area by hand.
- Tries to refute every candidate. What survives is reported with `file:line`,
  the attack path, a severity and the smallest fix; a suspicion with a missing
  fact is listed apart, without a severity.
- Also vets a skill or an MCP server before you install it.

Limits: it reads source and never runs your code, contacts a deployed system,
prints a secret or edits a file. It audits only systems you own. It does not
replace a penetration test, and two runs can find different things.

To review one pull request in general, use
[review-anything](https://github.com/flotoz/Skills/blob/main/plugins/review-it/README.md).

## License

[MIT](LICENSE)
