# Create Video

Routes and executes end-to-end video creation from scratch or editing of
existing footage using one strict pipeline: **direction → probe → plan
(fact-check) → preview (contact/turnaround sheet) → produce → check → verify**.

Part of [flotoz/Skills](https://github.com/flotoz/Skills) · MIT licensed ·
releases tagged `create-video-v*`

## Skills

| Skill                                        | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [create-video](skills/create-video/SKILL.md) | Explains a subject in a short or a ten-minute film with checked sources, helps choose the format, style and movement with a decision tree, studies outliers before a series for a feed, builds product launch films, films pages made with GSAP or CSS, edits raw footage from an edit file (story, transitions, effects, callouts, figures, music, every format), finds free media with its licence, says a script with a local voice, makes YouTube thumbnails to compare and checks that an episode does not repeat the last ones, and routes creation across HTML/Playwright, HyperFrames, Remotion, Blender CLI 3D, Hunyuan3D, MapAnything, Manim, CLI editors, the agent's own image/video generation when it has one, and opt-in external GenAI with fact-check & preview gates |

## Prerequisites

- **Optional (agent-native visuals):** an agent with a built-in image or video
  tool. The skill detects it, uses it first, and falls back to local engines.
- **Node.js** (for `check_video_plan.mjs`, zero external dependencies).
- **Optional (HTML/WebGL rendering & `--contact-sheet`):**
  - Pinned Playwright and `ffmpeg-static` (used when no system `ffmpeg` is on
    `PATH`), then its Chromium:

    ```bash
    npm ci --prefix ~/.agents/skills/create-video/scripts
    npx --prefix ~/.agents/skills/create-video/scripts playwright install chromium
    ```

  - Without FFmpeg, `.webm` falls back automatically to VSync-paced Playwright
    `recordVideo`.
- **Optional (transcripts with word times, synthetic voice):** [`uv`](https://docs.astral.sh/uv/). It runs
  `scripts/transcribe.py` and `scripts/speak.py` with their fixed packages; each model is downloaded once.
- **Optional (3D animation, turnaround sheets & CLI editing):**
  - **3D**: Blender CLI (`blender -b`), and a local CUDA GPU for `Hunyuan3D-2` or `MapAnything`.
  - **CLI editing & audio**: `ffmpeg`/`ffprobe`, `auto-editor`, `scenedetect` (PySceneDetect), `melt` (MLT), `opentimelineio`.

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

claude.ai: download `create-video.zip` from the latest `create-video-v*`
[release](https://github.com/flotoz/Skills/releases) and upload it in the
Skills settings.

To update, run `claude plugin marketplace update flotoz-skills`, then
`claude plugin update create-video@flotoz-skills` and restart Claude Code. For the other
install methods, run the same command again (`npx skills update` with npx).

## Use

```text
/create-video Create a 15-second 1080p 60 FPS teaser for our new release
/create-video Turn this article into a 30-second film with characters
/create-video I need a motion design video for my app: which format, style and animation?
/create-video Make a 15-second launch film from this screenshot, for our site and for Instagram
/create-video Study what works in this TikTok niche, then propose a format for my series
/create-video Turn this GSAP page into an 8-second vertical MP4
/create-video Make a TikTok explainer: an avatar tells it, with illustrations and clips in between
/create-video Edit these rushes into a 45-second vertical and a 3-minute horizontal video, with our figures on screen
/create-video Explain this subject in a 10-minute YouTube film with data and sources, then in a 45-second TikTok
/create-video Here is episode 4 of my channel without a face: voice-over, three thumbnails, and is it too close to the others?
/create-video Here is the retention export of my video: what should I change?
/create-video Find free clips to illustrate this script, with their licences
/create-video Turn these figures into a serious, studio-quality film, no cartoon
```

- Asks four questions at most, always in the same form, with a recommended answer, and
  proposes one direction (goal, format, style, movement, engine). Then come three ideas and
  a preview sheet, before the full render.
- Checks each figure and quote against a source, or labels it as illustrative.
- Works locally by default; a paid API needs your explicit approval.
- Never overwrites your footage: every edit goes to a new file.

## License

[MIT](LICENSE)
