# Sources

Checked on 2026-12-24. Editions change: before citing one to a user, open the
page and give the date.

## Standards

| Source                                                                                         | Edition seen             | Use for                           |
| ---------------------------------------------------------------------------------------------- | ------------------------ | --------------------------------- |
| [OWASP Top 10](https://owasp.org/Top10/2025/)                                                  | 2025                     | Web application categories        |
| [OWASP API Security Top 10](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)         | 2023                     | Object and function authorization |
| [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)        | 5.0.0                    | Verifiable requirements           |
| [OWASP Top 10 for LLM Applications](https://genai.owasp.org/top-10-for-llm-applications-2026/) | 2026                     | Applications that call a model    |
| [OWASP Top 10 for Agentic Applications](https://genai.owasp.org/agentic-applications-2026/)    | 2026                     | Agents and tools                  |
| [OWASP MCP Top 10](https://owasp.org/www-project-mcp-top-10/)                                  | 2025, beta               | MCP servers                       |
| [OWASP Agentic Skills Top 10](https://owasp.org/www-project-agentic-skills-top-10/)            | 1.0-2026, in development | Skills and plugins                |
| [SLSA](https://slsa.dev/spec/)                                                                 | 1.2                      | Build and release integrity       |
| [CWE](https://cwe.mitre.org/)                                                                  | not versioned here       | Naming a weakness                 |
| [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use)  | live page                | Workflow hardening                |

## Prioritizing a CVE

- [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog):
  vulnerabilities known to be exploited.
- [EPSS](https://www.first.org/epss/): estimated probability of exploitation in
  the next 30 days.
- [OSV](https://osv.dev/): advisories by package version.

## Release age

Read on 2026-12-25:
[Dependabot](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference) ·
[Renovate](https://docs.renovatebot.com/key-concepts/minimum-release-age/) ·
[npm](https://docs.npmjs.com/cli/v11/using-npm/config) ·
[pnpm](https://pnpm.io/settings/dependency-resolution) ·
[Yarn](https://yarnpkg.com/configuration/yarnrc) ·
[Bun](https://bun.sh/docs/pm/cli/install) ·
[uv](https://docs.astral.sh/uv/reference/settings/) ·
[pip](https://pip.pypa.io/en/stable/cli/pip_install/)

## Why findings are challenged

- [LLM-based Vulnerability Detection at Project Scale](https://arxiv.org/abs/2601.19239)
  (January 2026): most sampled warnings were false, for classic tools too, and
  shallow reasoning across functions was the first cause.
- [Semgrep's test of coding agents](https://semgrep.dev/blog/2025/finding-vulnerabilities-in-modern-web-apps-using-claude-code-and-openai-codex/)
  (September 2025): real flaws among many false ones, and different results from
  one run to the next.
- [Trail of Bits on skill distribution](https://blog.trailofbits.com/2026/06/03/the-sorry-state-of-skill-distribution/)
  (June 2026): marketplace skill scanners bypassed with simple tricks.

## Tools

[betterleaks](https://github.com/betterleaks/betterleaks) ·
[Trivy](https://trivy.dev/latest/docs/) · [zizmor](https://docs.zizmor.sh/) ·
[Opengrep](https://github.com/opengrep/opengrep) ·
[OSV-Scanner](https://google.github.io/osv-scanner/) ·
[OSV API](https://google.github.io/osv.dev/api/) ·
[deps.dev API](https://docs.deps.dev/api/v3/) ·
[npm audit](https://docs.npmjs.com/cli/commands/npm-audit)
