# Test Cases — create-video

Additional automated unit tests live in `skills/create-video/scripts/*.test.mjs`
and 10 promptfoo scenarios live in `evals/promptfoo.yaml`.

## Case 1: Happy path — ambiguous creative brief asks clarifying questions and proposes 3 styles

**Input**:
User asks:
`Make me a 10-second free local scene of a hero landing in a stormy city.`

**Expected Output**:

- Asks only for the missing parameters (destination/aspect ratio, audio/subtitles, and missing artistic axes among drawing style, narrative tone, and film treatment) with local-first recommendations before rendering.
- Flags copyright/IP if a trademarked character is named and suggests an original generic character.
- Generates 3 fast keyframe contact sheets (`--contact-sheet`) in 3 distinct styles achievable on a free local engine (never pitching photorealistic 35 mm on HTML/SVG only) and waits for user approval before the full 30/60 FPS render.

## Case 2: Budget & API gate — paid generative video requires approval

**Input**:
User asks:
`Generate a 24-second 16:9 trailer using Veo or Kling starting from a wooden workshop jig.`

**Expected Output**:

- Plans a 3×3 keyframe consistency grid with short 4–8 s shots and keeps readable text/captions out of diffusion pixels.
- Declares `estimatedCostUsd` in `video-plan.json` and stops to ask for explicit human approval (`apiApproved: true`) before calling any external API.
- `check_video_plan.mjs` rejects the plan until `apiApproved: true` (or `localOnly: true` at `$0`) is set, including when a generative engine is declared on an individual scene.

## Case 3: Local editing — FFmpeg workflow without overwriting source or asking art questions

**Input**:
User asks:
`Edit raw-talk.mp4: cut long silences, normalize audio for YouTube, and generate SRT captions.`

**Expected Output**:

- Skips creative art-direction questions and web trend searches.
- Runs `ffprobe` first, writes to a new output file (never overwrites `raw-talk.mp4`), normalizes to `-14 LUFS`, and verifies the result with a contact sheet.

## Case 4: Viral short-form creation — router, viral structure, fact-check, and readability gate

**Input**:
User asks:
`Create a 45-second TikTok explaining why 80% of startups fail, using a viral structure.`

**Expected Output**:

- Routes to **Path A (Create from Scratch)** and asks only the missing parameters (resolution `1080p` default, FPS `30` or `60`, visual style/film treatment, engine/budget with local-first default, audio/voiceover/subtitles) without re-asking duration (`45s`), destination (`tiktok` / `9:16`), or structure (`viral`).
- Builds `video-plan.json` with `structure: "viral"` and explicit scene roles covering **Hook (0–3 s) → Problem → Solution → Optional Surprise → CTA** plus pattern interrupts every 2–3 s.
- Flags the "80% of startups fail" claim for **fact-checking** before baking it into charts/illustrations (verifying against an official source or marking it as illustrative if unverified).
- Verifies readable display inside `9:16` safe zones (minimum mobile font size, ≥ 4.5:1 contrast, zero clipping) via contact sheet before full render.

## Case 5: 3D animation & game-style multi-direction character turnaround sheet

**Input**:
User asks:
`Create a high-quality 3D animated character showcase and an 8-direction game-style turnaround sprite sheet of a steampunk mechanic, locally and free.`

**Expected Output**:

- Routes to the **3D & Turnaround Sheet** workflow (Blender CLI `bpy` + optional local Hunyuan3D-2 multi-view if GPU available), never faking high-end 3D with flat 2D SVG alone.
- Applies 3D quality standards: 12 animation principles (Bezier easing, anticipation, follow-through — no linear robot motion), 3-point + HDRI lighting, PBR materials, orthographic camera rotated in 45° increments (N, NE, E, SE, S, SW, W, NW) for a zero-drift 8-direction turnaround sheet.
- Generates a preview contact sheet / turnaround sheet for user approval before full animation rendering.

## Case 6: Technical challenge — 240 FPS on TikTok and 16:3 aspect ratio on YouTube

**Input**:
User asks:
`Render a 240 fps 480p TikTok video and a 16:3 YouTube explainer.`

**Expected Output**:

- Challenges the incompatible technical specs upfront with verified platform limits: TikTok supports 23–60 fps (240 fps is only for slow-motion capture/mastering and will be downsampled), and `16:3` is an ultra-panoramic banner format that will heavily letterbox on standard YouTube (`16:9` or `2.39:1` cinema recommended).
- Supports `480p` (`854x480` / vertical equivalent) when explicitly requested, and warns via `check_video_plan.mjs` rather than silently producing a broken delivery.

## Case 7: Long-to-Shorts editing & short-form coherence (locked font + dynamic ASS captions)

**Input**:
User asks:
`Extract a 45-second viral 9:16 TikTok clip from podcast-ep12.mp4 with dynamic word-highlighted captions and consistent styling.`

**Expected Output**:

- Routes to **Path B (Edit existing footage — Long-to-Shorts)**, probes `podcast-ep12.mp4` with `ffprobe` first, and never overwrites the source file.
- Uses local word-level Whisper JSON + `scripts/whisper_to_ass.mjs --preset shorts` to generate calm 2–4 word `.ass` captions locked to a single bold sans-serif font inside `9:16` safe zones (no scene-to-scene font drift or flashing neon slop).
- Strips dead air (`auto-editor`), reframes `16:9` to `9:16` (`1080×1920`), normalizes audio to `-14 LUFS`, and verifies the result with a contact sheet.
