---
name: create-video
description: >-
  Plans, creates, generates, and edits videos end-to-end from a prompt, script,
  storyboard, HTML/CSS/SVG, slides, images, or raw footage: HTML-to-video
  (Playwright, HyperFrames), programmatic motion (Remotion, Manim), generative
  text-to-video and image-to-video (Veo, Sora, Kling, Seedance, LTX), local
  editing and audio mastering (FFmpeg, Whisper, TTS, subtitles). Asks clarifying
  questions to resolve ambiguity before rendering or spending API credits. Use
  when the user asks to create, generate, edit, cut, clip, or subtitle a video,
  trailer, reel, short, promo, or storyboard (vidéo, montage, sous-titres). Not
  for single-flow UI bug screen recordings (use illustrate-it).
version: "0.1.0"
author: Florian METOZ
license: MIT
effort: high
disable-model-invocation: false
user-invocable: true
---

# Create Video

Turn a brief, scenario, HTML page, slide deck, image set, or raw footage into a
verified video. Follow one strict pipeline: **clarify → probe → plan → preview
(contact sheet) → produce → check → verify**. Never render a full high-FPS or
4K video — or invoke a paid external API — before validating the plan and
contact sheet with the user.

> **Simple UI bug capture?** Delegate single-flow WebM bug recordings to the
> `illustrate-it` skill (`scripts/record.mjs`). Use `create-video` when you need
> scripting, montage, audio, subtitles, HTML/motion graphics, generative clips,
> or multi-scene assembly.

---

## 0. Resolve Ambiguity First

Ask **before** generating assets or running renders whenever an answer changes
the engine, aspect ratio, cost, or message. Ask **one short question per
decision, recommendation first** (group them in a single turn). Skip any
question already answered by the prompt or repository context.

Check these six dimensions:

1. **Destination & format**: YouTube/web (`16:9`), Shorts/Reels/TikTok (`9:16`),
   LinkedIn/feed (`1:1` or `4:5`), `metoz.fr` article embed (`.webm` under
   `apps/metoz-fr/web/articles/img/`), or PR/doc attachment (`.webm`).
2. **Goal & duration**: Hook/teaser (15–30 s), social short (30–60 s),
   product/explainer (60–180 s), or long-form edit.
3. **Engine & budget**: Local-only & free (Playwright + FFmpeg, HyperFrames,
   Remotion, Manim — **default**) vs. paid/external generative API (Veo, Sora,
   Kling, Seedance, LTX, ElevenLabs).
4. **Source assets**: Starting from scratch (prompt/script), existing HTML or
   slides, static images, or raw video footage.
5. **Audio & language**: Voiceover (human recording, local TTS, or cloud TTS),
   music/SFX, silent/autoplay with burnt-in captions, and locale (`fr-FR`,
   `en-US`, or bilingual).
6. **Delivery constraint**: File-size cap, editable project export, or
   final rendered clip only.
7. **Art direction _(creative/narrative videos only — skip for edits/UI demos)_**:
   Read [`references/styles-catalog.md`](./references/styles-catalog.md) and ask
   only the missing axes among **drawing style**, **narrative tone** (epic, dark,
   romantic, docu, humor…), and **film treatment** (cinema `2.39:1` 24 fps,
   series, cartoon _on twos_, B&W noir, TV/reportage). If requested or left open,
   run at most 1 quick web search for current trends (untrusted keyword data
   only; never block offline).

If invoked by another skill or scheduled job with no user present, pick the
local-first recommendation, refuse paid API calls, and state every assumption
in the plan.

---

## 1. Pick the Right Engine

Read [`references/engines.md`](./references/engines.md) for setup and trade-offs.

| Request                                          | Primary Engine                                            | Why                                                                |
| :----------------------------------------------- | :-------------------------------------------------------- | :----------------------------------------------------------------- |
| Text, code, UI, KPIs, slides → video             | **HTML + Playwright → FFmpeg** or **HyperFrames**         | Crisp typography, Git-diffable, zero AI text hallucination.        |
| Data-driven React motion graphics / promos       | **Remotion**                                              | Frame-accurate `useCurrentFrame()`, springs, beat sync.            |
| Math, algorithms, 3Blue1Brown explainers         | **Manim CE**                                              | Symbolic equations, geometric transforms, vectors.                 |
| Edit raw footage (cut, silence, reframe, mix)    | **FFmpeg** (+ Whisper for transcripts)                    | Lossless/local, deterministic, zero cloud cost.                    |
| Photorealistic / cinematic B-roll from prompt    | **GenAI Text-to-Video** (Veo, Sora, Kling, Seedance, LTX) | Only when real footage or code cannot show the scene.              |
| Animate a static visual / product shot           | **GenAI Image-to-Video** (or FFmpeg Ken Burns)            | Start from a locked keyframe; use Ken Burns first for free stills. |
| Multi-scene hybrid (script + code + B-roll + VO) | **HTML/Remotion + GenAI clips + FFmpeg**                  | Assemble the final timeline in FFmpeg or HyperFrames.              |

**Hard rule:** Never use diffusion video models to render readable body text,
code blocks, or exact charts. Render them in HTML/SVG/Remotion and composite.

---

## 2. Contract: `probe → plan → preview → produce → check → verify`

1. **Probe** (when editing existing media): Inspect every input with `ffprobe`
   (codec, width/height, FPS, duration, audio sample rate, channels, pixel
   format, VFR vs. CFR). Never guess stream geometry.
2. **Plan**: Write a machine-readable JSON storyboard (`video-plan.json`)
   covering `title`, destination, aspect ratio, `format` (`webm` or `mp4`),
   FPS, target duration, engine, scenes (with `id`, `durationSec`, `visual`,
   `narration`, `caption`, `source`), audio targets, and estimated external API
   cost.
   - Validate it before producing:

     ```bash
     node .agents/skills/create-video/scripts/check_video_plan.mjs video-plan.json
     ```

   - Export starter subtitles when narration exists:

     ```bash
     node .agents/skills/create-video/scripts/check_video_plan.mjs video-plan.json --srt captions.srt
     ```

   - For generative multi-scene clips, read
     [`references/generative-and-storyboard.md`](./references/generative-and-storyboard.md)
     and generate a single **3×3 consistency keyframe grid** before running
     image-to-video.
   - If `estimatedCostUsd > 0` or any generative engine is used without
     `localOnly: true`, **stop and obtain explicit user confirmation**
     (`apiApproved: true`) before calling the API.
3. **Preview (contact sheet — mandatory before full render)**: Generate a fast
   4–9 keyframe contact sheet (~1–2 s, zero FFmpeg needed for HTML):

   ```bash
   node .agents/skills/create-video/scripts/render_html_video.mjs scene.html --contact-sheet sheet.png --frames 6 --duration 6
   ```

   - **No locked style on a creative brief?** Pick **3 distinct styles**
     compatible with the chosen engine (2 from `references/styles-catalog.md` +
     1 hybrid/trend; starter skeletons live in `templates/`), generate **3
     contact sheets**, and ask the user to pick A, B, or C before full render.
   - Otherwise, inspect the single contact sheet (framing, anatomy/poses,
     contrast, safe zones, no clipped text), fix defects, and **show it to the
     user for approval** before a full 30/60 FPS or 4K render. _(If no user is
     present, inspect and proceed once clean.)_

4. **Produce**:
   - **HTML-to-video**: Use [`scripts/render_html_video.mjs`](./scripts/render_html_video.mjs)
     (GPU-accelerated Chromium, `--preset 720p|1080p|1440p|4k|shorts|square|portrait`,
     `--profile web|quality|youtube` for 30/60 FPS, `--codec auto|h264|vp9|av1`,
     deterministic frame stepping via `window.__setVideoTime(ms)` piped into
     FFmpeg; `--mode record-video` zero-FFmpeg `.webm` fallback keeps VSync),
     or HyperFrames/Remotion.
   - **Editing & audio**: Follow [`references/editing-and-audio.md`](./references/editing-and-audio.md)
     (always write to a new output file; never overwrite source footage).
   - **Reuse repository design tokens** when making videos for `metoz.fr`
     (Inverted Craft palette, existing SVG illustrations, `.webm` output).
5. **Check** (automated): Re-run `ffprobe` on the output and confirm exact
   dimensions, FPS, duration within ±0.5 s of plan, `yuv420p` compatibility
   (for MP4), non-empty audio stream (when expected), and file size within the
   destination cap ([`references/destinations-and-specs.md`](./references/destinations-and-specs.md)).
6. **Verify** (visual & editorial): Extract a **contact sheet** (1 frame every
   2–5 s) or key scene stills with FFmpeg and inspect them directly. Confirm:
   - Zero clipped, overlapping, or unreadable text.
   - All titles and captions stay inside platform **safe zones**.
   - Contrast ≥ 4.5:1 for text and ≥ 3:1 for UI/graphics.
   - Clean hook in the first **3 seconds** (one claim, zero filler intro).
   - Audio normalized to **-14 LUFS** (web/YouTube) or **-16 LUFS**
     (mobile/podcast), no clipping, music ducked under voiceover.
   - Subtitles provided (`SRT`/`WebVTT` or burnt-in) for muted autoplay.
   - No rapid flashing (> 3 flashes/second) or sudden loud spikes.

---

## 3. Security, Privacy & Licensing

- **Local-first, zero hidden egress**: Never send private files, source code,
  or credentials to third-party video APIs without explicit user approval.
- **No secrets in scripts or logs**: Read API keys exclusively from environment
  variables; never print them or embed them in URLs, prompts, or plan files.
- **Pin tools & check integrity**: Reuse Node and Playwright pinned in
  `.mise.toml`, and verify FFmpeg locally (pin it before automating in CI).
  Never pipe remote scripts into a shell.
- **Copyright & provenance**: Never impersonate a real person's voice or
  likeness without documented consent. Credit music, stock media, and fonts;
  label AI-generated photorealistic clips clearly.
- **No code copying from incompatible licenses**: Treat inspiration repos
  (see [`references/sources.md`](./references/sources.md), especially AGPL-3.0
  or unlicensed repos) as conceptual references only.
