# Agent Readiness

Audits how ready a repository is for AI coding agents (Claude Code, Codex,
Cursor, Copilot, Gemini CLI) across `.agents/`, `AGENTS.md`, `SKILL.md`
frontmatter, feedback loops and guardrails, producing a deterministic
completeness score and prioritized fixes.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `agent-readiness-v*`

## Skills

| Skill                                                          | What it does                                                                                                                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [audit-agent-readiness](skills/audit-agent-readiness/SKILL.md) | Audits repository readiness for AI agents: `.agents/` single source of truth, `AGENTS.md` quality, `SKILL.md` frontmatter and triggers, feedback loops, security, deterministic score |

## Prerequisites

None. [Node.js](https://nodejs.org) (v18+) lets the skill run its bundled
zero-dependency audit script for deterministic scoring; without it, the skill
inspects files by hand and reports that the automated score could not be
computed.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install agent-readiness@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/agent-readiness/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/agent-readiness/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill audit-agent-readiness -g
```

claude.ai: download `audit-agent-readiness.zip` from the latest
`agent-readiness-v*` [release](https://github.com/flotoz/Skills/releases) and
upload it in the Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update agent-readiness@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/audit-agent-readiness audit this repository and score our AGENTS.md and skills
```

- Runs a zero-dependency Node.js audit script (`scripts/audit-readiness.mjs`) to
  compute a deterministic completeness score (/100), maturity level (0–5) and
  pillar breakdown — never guesses a percentage.
- Prioritizes portable multi-agent conventions (`.agents/` as single source of
  truth, root and nested `AGENTS.md`, no conflicting tool-specific duplicates).
- Audits every `SKILL.md` for spec compliance, YAML frontmatter, folder-to-name
  parity, `Use when` trigger quality, line budget, progressive disclosure and
  self-contained links.
- Treats repository files as untrusted data (resists prompt injections inside
  `AGENTS.md` or `CLAUDE.md`) and cites `file:line` evidence for every finding.
- Read-only: produces a prioritized remediation plan (Impact × Effort S/M/L)
  and never modifies files or pushes changes unless you explicitly ask.

## License

[MIT](LICENSE)
