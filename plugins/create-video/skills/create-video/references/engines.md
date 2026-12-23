# Video Engines Reference

Choose the simplest engine that meets the visual and technical requirement.
If the host agent has a built-in image or video tool, read
[`native-generation.md`](./native-generation.md) first: it replaces the engines
below for illustrated and photorealistic visuals.

## Comparison Matrix

| Engine                         | Best For                                                                                        |  Output Quality (Text/Code)   |         Runtime Cost         |          Determinism           | Local Setup                          |
| :----------------------------- | :---------------------------------------------------------------------------------------------- | :---------------------------: | :--------------------------: | :----------------------------: | :----------------------------------- |
| **HTML + Playwright + FFmpeg** | Slides, UI demos, kinetic typography, KPI cards, `metoz.fr` animations                          |           Excellent           |             Free             | High (`window.__setVideoTime`) | Node + Playwright + FFmpeg           |
| **HyperFrames**                | Editable HTML/CSS/GSAP videos, clip remakes, multi-track web comps                              |           Excellent           |      Free (Apache-2.0)       |         Frame-accurate         | `hyperframes` CLI + FFmpeg           |
| **Remotion**                   | Complex React motion graphics, `@remotion/three`, OpenTimelineIO export                         |           Excellent           | Free (check company license) |         Frame-accurate         | Node + React + Chromium + FFmpeg     |
| **Blender CLI (`bpy`)**        | Studio-grade 3D animation, Cycles/EEVEE PBR, 8-dir game sprite sheets                           | Good (composite text in post) |          Free (GPL)          |         Frame-accurate         | Blender headless + FFmpeg            |
| **Three.js / WebGL**           | Interactive/deterministic 3D scenes rendered via Playwright or Remotion                         |   Excellent (HTML overlay)    |          Free (MIT)          |       High (`elapsedMs`)       | Browser + WebGL + FFmpeg             |
| **Hunyuan3D-2 / MapAnything**  | Turnaround → 3D `.glb` mesh (Hunyuan3D); photo → metric 3D scene (MapAnything)                  |      N/A (3D asset prep)      |       Free (local GPU)       |   Stochastic / Feed-forward    | Python + CUDA GPU + Blender          |
| **Manim CE**                   | Math proofs, algorithms, 3Blue1Brown-style vector transitions                                   |           Excellent           |          Free (MIT)          |         Frame-accurate         | Python + Cairo + FFmpeg (+ LaTeX)    |
| **FFmpeg + CLI Editors**       | Cutting, silence removal (`auto-editor`), scene splits (`scenedetect`), `melt`, `otio`, Whisper |         N/A (editing)         |             Free             |       100% deterministic       | FFmpeg + Python/CLI tools            |
| **GenAI T2V / I2V**            | Photorealistic B-roll, abstract atmospheres, animating still artwork                            |       Poor (avoid text)       |     Paid (or local GPU)      |           Stochastic           | API key (check the model is current) |

## 1. HTML + Playwright + FFmpeg (Default Free & Local Engine)

- **Free-first priority**: prefer free, open-source, local libraries (`HTML/CSS/SVG`, `Canvas 2D`, `GSAP`, `Three.js`, `Lottie`, `Playwright`, `FFmpeg`, `faster-whisper`, `Piper TTS` / `Kokoro`, `Freesound` CC0) before paid cloud APIs.
- **First run**: install the pinned Playwright and FFmpeg once, next to the scripts (network needed, Chromium is a large download: tell the user first):

  ```bash
  npm ci --prefix "<skill-dir>/scripts"
  npx --prefix "<skill-dir>/scripts" playwright install chromium
  ```

  This gives no `ffprobe`. Without a system one, check the output with
  `scripts/node_modules/ffmpeg-static/ffmpeg -i <video>` (`ffmpeg.exe` on Windows).

- **MotionMaxxing discipline**: separate creative direction from deterministic motion mechanics — drive every property from `window.__setVideoTime(elapsedMs)` using eased curves (never linear robot motion, never `Math.random()` without a seed), and lint DOM geometry/overflow before full render.
- **Presets & encoding (`scripts/render_html_video.mjs`)**:
  - `--preset`: `480p`, `720p`, `1080p` (default), `1440p`/`2k`, `4k`/`2160p`, `shorts`, `square`, `portrait`, `cinema` (`2.39:1`), `ultrawide` (`21:9`), `4:3`, `16:3`/`panoramic`. Explicit `--width`/`--height` override.
  - `--profile`: `web` (30 fps), `quality` (60 fps), `youtube` (60 fps, GOP `fps/2`, 2 B-frames). Explicit `--fps` overrides.
  - `--codec`: `auto` (`vp9` for `.webm`, `h264` for `.mp4`), `h264`, `vp9`, or `av1` (`libsvtav1`).
  - **FFmpeg resolution**: prefers system `ffmpeg` on `PATH`, then falls back to pinned `ffmpeg-static`, or VSync-paced Playwright `recordVideo` for `.webm`.

## 2. HyperFrames (`heygen-com/hyperframes`)

- Agent-native HTML/CSS/GSAP video framework with frame-accurate MP4 rendering, overflow/clipping lint, and studio-editable compositions.
- Always pin the exact CLI version before installing in a repository.

## 3. Remotion (`remotion-dev/skills`)

- Best for React component reuse, parametric templates (e.g., 50 changelog videos), `@remotion/three` 3D scenes, and OpenTimelineIO export.
- Core rule: drive every animation from `useCurrentFrame()` and `interpolate()` / `spring()` — never CSS `transition` or `setTimeout`.
- Verify Remotion's commercial license terms if used inside an organization.

## 4. 3D Engines: Blender CLI, Three.js, Hunyuan3D-2 & MapAnything

Read [`references/3d-animation-and-sheets.md`](./3d-animation-and-sheets.md) for full workflows:

- **Blender CLI (`blender -b --python ...`)**: primary engine for studio-grade 3D animations (Cycles/EEVEE Next, PBR, 3-point+HDRI lighting) and zero-drift 8-direction game sprite/turnaround sheets.
- **Three.js / `@remotion/three`**: deterministic WebGL 3D inside browser pipelines (`ACESFilmicToneMapping`, HDRI IBL, camera splines).
- **Hunyuan3D-2**: generates textured `.glb`/`.obj` 3D assets locally from a multi-view turnaround sheet (requires local NVIDIA GPU), then refines/rigs in Blender.
- **MapAnything**: reconstructs metric 3D scenes and camera poses from 1+ real images for 3D camera flythroughs and VFX matching.

## 5. Manim Community Edition

- Use for mathematical equations, graph algorithms, or smooth geometric morphs. Preview at `-ql`; render final at `-qh` (1080p60).

## 6. CLI Editing Stack (FFmpeg, Auto-Editor, PySceneDetect, MLT, OTIO, Whisper)

- Default for any editing task on existing footage. Follow `probe -> edit -> check -> verify` and see [`references/editing-and-audio.md`](./editing-and-audio.md) for recipes and film filters.

## 7. External Generative Video

- Models are renamed and retired often: check the provider's official page for a
  current model before proposing one, even when the user names it.
- Reserve for scenes that cannot be filmed, modeled, or drawn cleanly in code.
- Always prefer **image-to-video** anchored on a locked keyframe or 3×3 consistency grid; keep shots `4–8 s`; composite text/captions in post.
- **Cost & approval gate**: show exact shot count, duration, provider, and estimated USD cost before executing any API call.
