# Video Engines Reference

Choose the simplest engine that meets the visual and technical requirement.

## Comparison Matrix

| Engine                         | Best For                                                                      | Output Quality (Text/Code) |         Runtime Cost         |             Determinism             | Local Setup                               |
| :----------------------------- | :---------------------------------------------------------------------------- | :------------------------: | :--------------------------: | :---------------------------------: | :---------------------------------------- |
| **HTML + Playwright + FFmpeg** | Slides, UI demos, kinetic typography, KPI cards, `metoz.fr` animations        |         Excellent          |             Free             | High (with `window.__setVideoTime`) | Node + Playwright + FFmpeg                |
| **HyperFrames**                | Editable HTML/CSS/GSAP videos, clip remakes, multi-track web comps            |         Excellent          |      Free (Apache-2.0)       |           Frame-accurate            | `hyperframes` CLI + FFmpeg                |
| **Remotion**                   | Complex React motion graphics, data-driven promos, OpenTimelineIO export      |         Excellent          | Free (check company license) |           Frame-accurate            | Node + React + Chromium + FFmpeg          |
| **Manim CE**                   | Math proofs, algorithms, 3Blue1Brown-style vector transitions                 |         Excellent          |          Free (MIT)          |           Frame-accurate            | Python + Cairo + FFmpeg (+ LaTeX)         |
| **FFmpeg (+ Whisper)**         | Cutting, trimming, silence removal, punch-ins, reframing, audio mix, captions |       N/A (editing)        |             Free             |         100% deterministic          | FFmpeg (+ `whisper` / `faster-whisper`)   |
| **GenAI T2V / I2V**            | Photorealistic B-roll, abstract atmospheres, animating still artwork          |     Poor (avoid text)      |     Paid (or local GPU)      |             Stochastic              | API key (Veo, Sora, Kling, Seedance, LTX) |

## 1. HTML + Playwright + FFmpeg (Default Free & Local Engine)

- **Free-first priority**: prefer free, open-source, local libraries (`HTML/CSS/SVG`, `Canvas 2D`, `GSAP`, `Three.js`, `Lottie`, `Playwright`, `FFmpeg`, `faster-whisper`, `Piper TTS` / `Kokoro`, `Freesound` CC0) before introducing paid cloud APIs.
- Build a single self-contained HTML file at the exact target resolution (e.g., `1920x1080` or `1080x1920`).
- Expose `window.__setVideoTime(elapsedMs)` to seek animations deterministically (CSS custom properties, inline SVG transforms, `Canvas 2D`, or Web Animations API `animation.currentTime = elapsedMs`). Avoid `Math.random()` (use a seeded PRNG) so every frame is reproducible.
- **GPU & high-FPS Playwright optimization** (applied automatically by `scripts/render_html_video.mjs`):
  - **Resolution presets (`--preset`)**: `720p` (`1280x720`), `1080p` (`1920x1080`, default), `1440p`/`2k` (`2560x1440`), `4k`/`2160p` (`3840x2160`), `shorts` (`1080x1920`), `square` (`1080x1080`), `portrait` (`1080x1350`). Explicit `--width`/`--height` override the preset.
  - **Encoding profiles (`--profile`)**:
    - `web` (**30 FPS** default): VP9 CRF 30, H.264 CRF 23, AV1 CRF 32 (`-preset 6`), GOP `2 × fps` — ideal for Core Web Vitals, UI demos, and loops.
    - `quality` (**60 FPS** default): VP9 CRF 24, H.264 CRF 16, AV1 CRF 26 (`-preset 4`), GOP `2 × fps` — ideal for fast motion graphics, particles, and impacts.
    - `youtube` (**60 FPS** default): H.264 High CRF 16, **GOP `fps / 2`**, `-bf 2` (2 consecutive B-frames per YouTube guidelines). Explicit `--fps 24|30|60` always overrides.
  - **Codec (`--codec`)**: `auto` (`vp9` for `.webm`, `h264` for `.mp4`), `h264`, `vp9`, or `av1` (`libsvtav1`, 40–50% smaller than H.264).
  - **GPU launch flags**: `GPU_BASE_ARGS` enables GPU rasterization, zero-copy, WebGL, accelerated 2D canvas, ANGLE, and disables background throttling. Deterministic `ffmpeg` mode additionally enables `--disable-gpu-vsync --disable-frame-rate-limit`. Real-time `record-video` fallback **keeps VSync enabled** so `requestAnimationFrame` does not starve Chromium's CDP screencast encoder.
  - **Supersampling & fonts**: `--scale 1..4` (`deviceScaleFactor`) sharpens vector/text edges; waits for `document.fonts.ready` before frame 0.
  - **FFmpeg resolution**: prefers system `ffmpeg` on `PATH`, then falls back automatically to the pinned `ffmpeg-static` binary (`npm ci --prefix .agents/skills/create-video/scripts`) for zero-install deterministic 30/60 FPS on Windows/macOS/Linux.
  - **Zero-FFmpeg fallback**: when `ffmpeg` is missing and output is `.webm`, `--mode auto` falls back to `Playwright recordVideo` (real-time ~10–25 FPS VP8; install FFmpeg or `ffmpeg-static` for guaranteed zero-lag 30/60 FPS).
- Zero npm dependencies required inside the HTML itself; ideal for `metoz.fr` (reuses `DESIGN_SYSTEM.md` tokens and SVG illustrations).

## 2. HyperFrames (`heygen-com/hyperframes`)

- Use when the user wants a reusable, studio-editable HTML/GSAP video project or needs to remake/reverse-engineer an existing video.
- Supports HTML compositions, CSS/GSAP timelines, overflow/clipping lint, and hot-reload preview.
- Always pin the exact CLI version before installing in a repository.

## 3. Remotion (`remotion-dev/skills`)

- Use when the user already has React components, needs reusable parametric templates (e.g., 50 changelog videos), or exports to OpenTimelineIO.
- Core discipline: drive every animation from `useCurrentFrame()` and `interpolate()` / `spring()` — never rely on CSS `transition` or `setTimeout`.
- Verify Remotion's commercial license terms if used inside an organization.

## 4. Manim Community Edition

- Use for mathematical equations, graph algorithms, or smooth geometric morphs.
- Prefer Manim CE (MIT) over the legacy ManimGL. Preview at low quality (`-ql`) during iteration; render final at `-qh` (1080p60).

## 5. FFmpeg + Whisper (Local Editing)

- Default for any editing task on existing footage.
- Follow `probe -> edit -> check -> verify` (see `editing-and-audio.md`).
- Use `faster-whisper` or `whisper.cpp` for local word-level timestamps (`SRT`/`VTT`/JSON) without sending audio to the cloud.

## 6. Generative Video (Veo, Sora, Kling, Seedance, LTX, Wan)

- Reserve for scenes that cannot be filmed or drawn cleanly in code (cinematic landscapes, physical metaphors, stylized B-roll).
- Always prefer **image-to-video** anchored on a locked keyframe (or a 3×3 consistency grid) over blind text-to-video.
- Keep clips short (4–8 s per shot), then assemble, trim, add typography, and mix audio in FFmpeg or HTML/Remotion.
- **Cost & approval gate**: Show the exact shot count, duration, provider, and estimated USD cost before executing any API call.

## Optional Observability

For multi-step agentic video pipelines (dozens of LLM/TTS/video-API calls), you can optionally instrument traces and prompt versions using an observability tool such as Langfuse (see `langfuse/skills`), keeping API payloads free of secrets and PII.
