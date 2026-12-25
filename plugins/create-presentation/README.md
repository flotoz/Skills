# Create Presentation

Turns a topic into a timed, fact-checked talk deck stored outside any git
repository (`~/talks/<YYYY-MM-DD>-<topic>/`): one claim per 1920×1080 HTML
slide, sourced figures, honest source-type labels, separate fact-checking into
`facts.md`, timed speaker notes, and optional export to a static PDF and a
presenter PPTX (one image per click step, notes in the notes pane) with
automated layout, contrast, font-size and timing checks.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `create-presentation-v*`

## Skills

| Skill                                                      | What it does                                                                                                                 |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [create-presentation](skills/create-presentation/SKILL.md) | Builds a timed, fact-checked HTML talk deck with sourced figures and exports static PDF + presenter PPTX via headless Chrome |

## Prerequisites

- **None** for authoring `slides.html` and `facts.md` (viewable in any browser).
- **Optional (for PDF/PPTX export & automated layout checks):**
  - A local Chrome or Chromium executable (or `CHROME=/path/to/chrome`). The
    exporter never downloads a browser binary automatically.
  - [uv](https://docs.astral.sh/uv/) (runs the PEP 723 script with pinned
    `python-pptx==1.0.2`), or Python 3.11+ with `python-pptx` installed.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install create-presentation@flotoz-skills
```

Any agent, macOS / Linux / Git Bash:

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-presentation/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-presentation/install.ps1 | iex
```

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill create-presentation -g
```

claude.ai: download `create-presentation.zip` from the latest
`create-presentation-v*` [release](https://github.com/flotoz/Skills/releases)
and upload it in the Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update create-presentation@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/create-presentation Prepare a 20-minute talk on Conway's Law for engineers
```

- Asks for the duration, audience and presenter, then proposes 5 titles and waits
  for your pick.
- Cites a source on screen for every figure, and checks each one again in
  `facts.md`.
- Uses system fonts and embedded images, so the deck opens offline.
- Refuses to write the deck inside a Git repository.

## License

[MIT](LICENSE)
