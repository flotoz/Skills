# Create Video

Plan, create, generate, and edit videos end-to-end from a prompt, script,
storyboard, HTML/CSS/SVG, slides, images, or raw footage using a strict
pipeline: **clarify → probe → plan → preview (contact sheet) → produce → check →
verify**.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `create-video-v*`

## Skills

| Skill                                        | What it does                                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [create-video](skills/create-video/SKILL.md) | Routes video creation and editing across HTML-to-video, Remotion, Manim, FFmpeg, and opt-in GenAI with contact sheets and budget gates |

## Prerequisites

- **Node.js** (for `check_video_plan.mjs`, zero external dependencies).
- **Optional (for HTML-to-video rendering & `--contact-sheet`):**
  - Playwright (with Chromium installed).
  - System `ffmpeg` on `PATH`, **or** install the pinned `ffmpeg-static` binary:

    ```bash
    npm ci --prefix ~/.agents/skills/create-video/scripts
    ```

  - Without FFmpeg, `.webm` falls back automatically to VSync-paced Playwright
    `recordVideo`.

## Install

Claude Code plugin:

```bash
claude plugin marketplace add flotoz/Skills
claude plugin install create-video@flotoz-skills
```

Any agent, macOS / Linux / Git Bash:

```bash
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-video/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-video/install.ps1 | iex
```

With `npx skills`:

```bash
npx skills add flotoz/Skills --skill create-video -g
```

## Use

```text
/create-video Create a 15-second 1080p 60 FPS teaser for our new release
```

## License

[MIT](LICENSE)
