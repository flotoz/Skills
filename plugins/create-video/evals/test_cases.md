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
