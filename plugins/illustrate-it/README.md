# Illustrate It

Turns a question about code, docs or data ("how does the worker run?", "what
is this screen made of?", "how did build time evolve?") into one verified,
accessible illustration that reads on light and dark themes.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `illustrate-it-v*`

## Skills

| Skill                                          | What it does                                                                                                                                                                                                    |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [illustrate-it](skills/illustrate-it/SKILL.md) | Picks destination and kind (workflow, mechanism, anatomy, architecture, exchange, lifecycle, structure, data, chart, 3D scene, recording), draws Mermaid/SVG/WebM from real sources, lints contrast and budgets |

## Prerequisites

- **Core (zero dependencies)**: [Node.js](https://nodejs.org) (v18+) runs the
  bundled unified linter (`scripts/check-illustration.mjs`) and SVG chart
  generator (`scripts/chart.mjs`). Without Node.js, the skill checks by hand
  and says so.
- **Optional rich generators**: `arch.mjs` (`elkjs`), `scene.mjs` (`three`),
  `record.mjs` and `preview-svg.mjs` (`playwright`), plus `render.sh`
  (`@mermaid-js/mermaid-cli`) use locked optional dependencies in
  `skills/illustrate-it/.mise.toml` and `mise.lock`. Install them only after
  confirming with the user:

```bash
mise trust -C ~/.agents/skills/illustrate-it && mise install -C ~/.agents/skills/illustrate-it
```

That is the folder of the install script and `npx skills`. For another install,
ask the agent for the skill's folder.

The skill never runs `mise trust`, `mise install`, or Playwright browser
installs without asking.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install illustrate-it@flotoz-skills
```

Any agent, macOS / Linux / Git Bash (installs into `~/.agents/skills`, plus
`~/.claude/skills` when Claude Code is detected):

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/illustrate-it/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/illustrate-it/install.ps1 | iex
```

Advanced options (`--agent`, `--project`, `--ref`): see the
[repository README](https://github.com/flotoz/Skills#advanced-options).

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill illustrate-it -g
```

claude.ai: download `illustrate-it.zip` from the latest `illustrate-it-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update illustrate-it@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/illustrate-it how does the job worker retry a failed job?
```

- Reads only the code, docs or data the question needs; every box, part or
  value maps to a `path:line`, a command or a named data source.
- Asks one question when a doubt would change the picture (which flow, which
  reader, where the chart's numbers come from); never invents a value.
- Picks destination and kind: workflow, mechanism, anatomy, architecture,
  exchange, lifecycle, structure, data, chart, 3D scene or screen recording.
- Uses a measured palette (WCAG contrast on white and dark pages), `accTitle`
  and `accDescr`, complexity budgets, and runs `check-illustration.mjs` when
  Node.js is available.
- Read-only: it never edits code or docs to make a picture fit, never installs
  packages without asking, and writes to a file only when you ask.
- Not for logos, icons or artwork: for those, your agent simply helps without
  it.

## License

[MIT](LICENSE)
