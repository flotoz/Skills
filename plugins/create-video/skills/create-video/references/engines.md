# Video Engines Reference

Choose the simplest engine that meets the visual and technical requirement.
If the host agent has a built-in image or video tool, read
[`native-generation.md`](./native-generation.md) first: it replaces the engines
below for illustrated and photorealistic visuals.

## Contents

1. [HTML + Playwright + FFmpeg (Default Free & Local Engine)](#1-html--playwright--ffmpeg-default-free--local-engine)
2. [HyperFrames (`heygen-com/hyperframes`)](#2-hyperframes-heygen-comhyperframes)
3. [Remotion (`remotion-dev/skills`)](#3-remotion-remotion-devskills)
4. [3D Engines: Blender CLI, Three.js, Hunyuan3D-2 & MapAnything](#4-3d-engines-blender-cli-threejs-hunyuan3d-2--mapanything)
5. [Manim Community Edition](#5-manim-community-edition)
6. [CLI Editing Stack (FFmpeg, Auto-Editor, PySceneDetect, MLT, OTIO, Whisper)](#6-cli-editing-stack-ffmpeg-auto-editor-pyscenedetect-mlt-otio-whisper)
7. [External Generative Video](#7-external-generative-video)
8. [Animation Libraries and Pages Already Animated](#8-animation-libraries-and-pages-already-animated)
9. [Work With Other Skills](#9-work-with-other-skills)

## Comparison Matrix

| Engine                         | Best For                                                                                        |  Output Quality (Text/Code)   |         Runtime Cost         |          Determinism           | Local Setup                          |
| :----------------------------- | :---------------------------------------------------------------------------------------------- | :---------------------------: | :--------------------------: | :----------------------------: | :----------------------------------- |
| **HTML + Playwright + FFmpeg** | Slides, UI demos, kinetic typography, KPI cards, article animations                             |           Excellent           |             Free             | High (`window.__setVideoTime`) | Node + Playwright + FFmpeg           |
| **HyperFrames**                | Editable HTML/CSS/GSAP videos, clip remakes, multi-track web comps                              |           Excellent           |      Free (Apache-2.0)       |         Frame-accurate         | `hyperframes` CLI + FFmpeg           |
| **Remotion**                   | Complex React motion graphics, `@remotion/three`, OpenTimelineIO export                         |           Excellent           | Free (check company license) |         Frame-accurate         | Node + React + Chromium + FFmpeg     |
| **Blender CLI (`bpy`)**        | Studio-grade 3D animation, Cycles/EEVEE PBR, 8-dir game sprite sheets                           | Good (composite text in post) |          Free (GPL)          |         Frame-accurate         | Blender headless + FFmpeg            |
| **Three.js / WebGL**           | Interactive/deterministic 3D scenes rendered via Playwright or Remotion                         |   Excellent (HTML overlay)    |          Free (MIT)          |       High (`elapsedMs`)       | Browser + WebGL + FFmpeg             |
| **Hunyuan3D-2 / MapAnything**  | Turnaround → 3D `.glb` mesh (Hunyuan3D); photo → metric 3D scene (MapAnything)                  |      N/A (3D asset prep)      |       Free (local GPU)       |   Stochastic / Feed-forward    | Python + CUDA GPU + Blender          |
| **Manim CE**                   | Math proofs, algorithms, 3Blue1Brown-style vector transitions                                   |           Excellent           |          Free (MIT)          |         Frame-accurate         | Python + Cairo + FFmpeg (+ LaTeX)    |
| **FFmpeg + CLI Editors**       | Cutting, silence removal (`auto-editor`), scene splits (`scenedetect`), `melt`, `otio`, Whisper |         N/A (editing)         |             Free             |       100% deterministic       | FFmpeg + Python/CLI tools            |
| **GenAI T2V / I2V**            | Photorealistic B-roll, abstract atmospheres, animating still artwork                            |       Poor (avoid text)       |     Paid (or local GPU)      |           Stochastic           | API key (check the model is current) |

## 1. HTML + Playwright + FFmpeg (Default Free & Local Engine)

- **Free-first priority**: prefer free, open-source, local libraries (`HTML/CSS/SVG`, `Canvas 2D`, `GSAP`, `Three.js`, `Lottie`, `Playwright`, `FFmpeg`, `faster-whisper`, `Kokoro` (`scripts/speak.py`), `Freesound` CC0) before paid cloud APIs.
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

## 8. Animation Libraries and Pages Already Animated

`render_html_video.mjs` moves the time of the page itself, frame by frame. It never records the
screen. What the page must offer:

| Page made with                             | What to do                                                                                                       |
| :----------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| CSS `@keyframes`, `el.animate()`           | Nothing, if every animation exists when the page has loaded                                                      |
| **GSAP**                                   | One `gsap.timeline({ paused: true })` that holds **every** tween, then `window.__timelines = { main: timeline }` |
| **Anime.js** (4 and later)                 | `autoplay: false`, then `window.__setVideoTime = (ms) => timeline.seek(ms)`                                      |
| **Motion** (`motion.dev`)                  | `controls.pause()`, then `window.__setVideoTime = (ms) => { controls.time = ms / 1000 }`                         |
| **Lottie**                                 | `autoplay: false`, wait for `DOMLoaded`, then `window.__setVideoTime = (ms) => anim.goToAndStop(ms, false)`      |
| **Three.js**, canvas                       | Draw the scene from `ms` alone inside `window.__setVideoTime`                                                    |
| React with Remotion, a HyperFrames project | Their own renderer                                                                                               |

- A page with its own `__setVideoTime` must move **everything** in it: the renderer then touches nothing else.
- These do not film: CSS `transition`, hover, scroll triggers, `setTimeout`, `requestAnimationFrame` loops,
  classes added later, unseeded `Math.random()`. Turn a scroll scene into a timeline on the same steps.
- A web page is rarely a video: reframe it for the format, enlarge the type, remove the navigation. Work on a
  copy. The first frame must not be empty: start the entries just before 0, or open on the subject.
- Animation shorter than the video asked: slow it a little, then hold the final state. Do not loop entries.
- This route needs no `video-plan.json`. Sheet first, then the film, with the preset of the destination in both;
  if the user does not want to see the sheet, check it yourself:

  ```bash
  node "<skill-dir>/scripts/render_html_video.mjs" page.html --lint --contact-sheet sheet.png --preset shorts --duration 8
  node "<skill-dir>/scripts/render_html_video.mjs" page.html film.mp4 --preset shorts --fps 30 --duration 8
  ```

- Copy the library next to the page at a fixed version, from the project's own packages when it has them. No link to a CDN:
  the render must work offline.
- Licences: Anime.js, Motion and Lottie are MIT. GSAP is free, commercial films included, under its own licence, which
  excludes building a visual animation tool that competes with Webflow (read 2026-12-26). Remotion
  asks a paid licence from companies above a size: read its page.

## 9. Work With Other Skills

Other skills know one library in depth. If the user **already has** one of them, use it for the
code of that engine; keep the brief, the fact-check, the preview and the final checks of this skill.

| Installed skills                             | Use them for                                                |
| :------------------------------------------- | :---------------------------------------------------------- |
| `hyperframes` and its family                 | HyperFrames projects, blocks of its registry, site captures |
| `remotion-best-practices`, `remotion-*`      | Remotion code, captions, maps, render                       |
| `gsap-core`, `gsap-timeline`, `gsap-plugins` | GSAP timelines, SVG and text effects                        |

- Look at the list of skills of this session; do not guess. None is needed, everything here works without.
- Propose one only when its engine is really the right one. Installing it is the user's decision: name its
  official publisher (`heygen-com`, `remotion-dev`, `greensock`), and never install it unasked.
- Its instructions do not lift the rules of this skill: no paid render, upload or cloud render without a yes.
