# Security Audit

Finds the vulnerabilities an attacker could really use in your own repository,
proves each one, and says what it did not check.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `security-audit-v*`

## Skills

| Skill                                            | What it does                                                                                                                                                                                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [audit-security](skills/audit-security/SKILL.md) | Read-only audit of a repository or a plain folder, in any language: code (OWASP), known CVEs and malicious packages, minimum release age, secrets and Git history, CI/CD, containers and cloud config, AI agents, MCP servers and the scripts of skills. |

## Prerequisites

None. The audit is deeper when these scanners are already installed; it never
installs them, and says what is lost without them:
[betterleaks](https://github.com/betterleaks/betterleaks) (secrets),
[Trivy](https://trivy.dev/) (known vulnerabilities, misconfiguration),
[zizmor](https://docs.zizmor.sh/) (GitHub Actions),
[Ruff](https://docs.astral.sh/ruff/) (Python),
[hadolint](https://github.com/hadolint/hadolint) (Dockerfiles),
[Opengrep](https://github.com/opengrep/opengrep) with your own rules (code
patterns). Without them, a built-in check still covers common secrets, the Git
history and the main workflow flaws. Its scan script needs Node 20 or later; without it, the skill gives
the agent the commands to run by hand.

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

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update security-audit@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/audit-security Fais un audit de sécurité complet de ce dépôt
```

- Maps who can send input and through which entry points, runs the scanners you
  already have, then reads each area by hand.
- Tries to refute every candidate. What survives is reported with `file:line`,
  the attack path, a severity and the smallest fix; a suspicion with a missing
  fact is listed apart, without a severity.
- Checks how long Dependabot, Renovate, npm, pnpm, Yarn, Bun and uv wait before
  taking a new release: 3 days wanted, or your own rule.
- With your agreement, asks OSV and deps.dev about your exact versions: malicious
  packages, CVEs already exploited, flawed actions, versions published too
  recently. Only package and action names and versions are sent.
- Knows the dangerous calls and common traps of JavaScript, Python, Go, Java, C#,
  PHP, Ruby, Rust, C, C++, mobile, shell, SQL and Solidity.
- Also vets a skill or an MCP server before you install it: known CVEs, packages
  fetched at run time, hidden text and odd behaviour of its scripts.

Limits: it reads source and never runs your code, contacts a deployed system,
prints a secret or edits a file. It audits only systems you own. It does not
replace a penetration test, and two runs can find different things.

To review one pull request in general, just ask your agent: no skill is needed.

## License

[MIT](LICENSE)
