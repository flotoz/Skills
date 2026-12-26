# Viral Video Structure, Fact-Checking & Readable Display

## Contents

1. [Opt-In Viral Video Blueprint](#1-opt-in-viral-video-blueprint)
2. [Short-Form Coherence & Anti-Slop Checklist](#2-short-form-coherence--anti-slop-checklist)
3. [Fact-Checked Illustrations & Claims Gate](#3-fact-checked-illustrations--claims-gate)
4. [Verified Readable Display & Automated `--lint` Gate](#4-verified-readable-display--automated---lint-gate)

---

## 1. Opt-In Viral Video Blueprint

A viral or popular-science **explainer** follows [`explainer-video.md`](./explainer-video.md) (hooks, payoff, `film.json`). For the other social shorts and product launches, this structure is opt-in: use it when the user asks for "viral" or for retention, or name it as the structure of the direction card. It is not one more question, and never for technical edits or bug demos:

| Beat                                 | Timing (30–60 s short) | Role in `video-plan.json` | Goal & Execution Rules                                                                                                                                                              |
| :----------------------------------- | :--------------------: | :-----------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Hook**                          |        `0–3 s`         |         `"hook"`          | Stop the scroll on frame 0: readable bold headline + strong visual + curiosity gap, contrarian claim, or high-stakes question. **Zero filler intro** ("Hey guys, welcome back..."). |
| **2. Problem**                       |        `3–12 s`        |        `"problem"`        | Name the concrete friction or costly mistake so the viewer immediately recognizes their own situation.                                                                              |
| **3. Solution**                      |       `12–35 s+`       |       `"solution"`        | Deliver the promised value concisely. Cut every sentence that does not advance the payoff.                                                                                          |
| **4. Surprise / Twist** _(optional)_ |        `3–8 s`         |       `"surprise"`        | Pattern-breaking data point, visual reveal, or ironic twist. Optionally loop the final phrase seamlessly back into the opening hook for >100% completion.                           |
| **5. CTA**                           |        `3–5 s`         |          `"cta"`          | One frictionless action: comment a keyword, save for later, follow for part 2, or visit a single link.                                                                              |

### Retention & Pacing Discipline

- **A visible change every 1.5 to 3 seconds**: alternate camera punch-ins (`1.12×`), B-roll cutaways, animated callouts, layout shifts, or subtle SFX accents (`whoosh`, `pop`, music drop) to reset attention.
- **Narration pace**: aim at 2.3 to 2.8 words per second; `3.2` is the limit (validated automatically by `scripts/check_video_plan.mjs`).
- **Plan validation**: set `"structure": "viral"` and `"role"` on each scene in `video-plan.json` so `check_video_plan.mjs` verifies that `hook`, `problem`, `solution`, and `cta` are present.

---

## 2. Short-Form Coherence & Anti-Slop Checklist

Viewers swipe away immediately when automated shorts feel stitched together or chaotic. Lock these 8 rules across **every** scene:

1. **Locked typography (≤ 2 font families total)**: Pick at most 1 Display/Headline font + 1 Body/Caption font (or 1 single family + optional Monospace for code). Keep font family, weight hierarchy, alignment, and text colors **identical** across every scene — never switch fonts or random neon colors from scene to scene.
2. **Locked color palette & visual anchor**: One background family, one primary ink, and one accent color across the whole short; never mix clashing template styles or morphing AI backgrounds.
3. **Calm, readable captions (2–4 words per phrase)**: Sync captions tightly to speech cadence using a single bold sans-serif font with dark outline/scrim (`scripts/whisper_to_ass.mjs`). Avoid frantic flashing rainbow/neon words, typos, or mid-word breaks.
4. **Strict safe zones**: Keep every title, badge, and caption inside platform margins (never hidden behind TikTok/Reels/Shorts UI icons).
5. **0-second hook & tight cuts**: Start mid-action or with a bold visual claim on frame 0 (no "Hey guys", no logo sting, no dead air or breaths).
6. **Balanced, clear audio**: Normalize voice to `-14 LUFS`, keep the music at least `18 dB` under speech, and ducked, eliminate volume jumps between clips, and avoid flat robotic TTS delivery when expressive voice matters.
7. **Play to the engine's strengths**: Never force diffusion AI into hyper-realistic human acting ("zombie stare" / warping hands) or readable body text; use deterministic HTML/Remotion/3D for graphics, data, and stylized visuals.
8. **Zero "slot-machine" B-roll**: Every visual must directly illustrate the exact sentence being spoken — cut generic filler.

---

## 3. Fact-Checked Illustrations & Claims Gate

Never bake unverified statistics, fabricated chart values, or misleading visual metaphors into rendered pixels:

1. **Audit every claim before scripting visuals**: extract all numbers, percentages, benchmarks, dates, quotes, and technical assertions from the brief.
2. **Verify against authoritative sources**: check official docs, primary datasets, or the user's own source files. Cite the source and year in a small lower-third caption or description when displaying public stats.
3. **Handle unverified or illustrative data honestly**: if a number cannot be verified (or is a placeholder in the prompt), ask the user for the source, replace it with a verified figure, or label the chart explicitly as **"Illustrative example" / "Synthetic data"**.
4. **Match illustration to reality**: diagrams, code snippets, and architecture visuals must match the actual system or concept being explained — never invent fake API flags or distorted chart axes (always start bar charts at zero unless clearly annotated).
5. **Plan flag**: set `"factChecked": true` in `video-plan.json` once claims and illustrations are verified (leaving `"factChecked": false` triggers a warning in `check_video_plan.mjs`).

---

## 4. Verified Readable Display & Automated `--lint` Gate

Every HTML/WebGL scene must pass both **automated DOM linting** and **visual contact-sheet inspection** before full rendering:

```bash
node "<skill-dir>/scripts/render_html_video.mjs" scene.html --lint --contact-sheet sheet.png --preset shorts --duration 6
```

`--lint` automatically checks sampled keyframes for clipped/overflowing text, overlapping text boxes, font sizes below resolution minimums, safe-zone violations, and **font-family drift (> 2 non-monospace families across scenes)**.

### Minimum Typography Thresholds

| Target Format                            | Primary Headline | Body / Callout Text | Caption / Subtitle | Max Words per On-Screen Card |
| :--------------------------------------- | :--------------: | :-----------------: | :----------------: | :--------------------------: |
| **1080p Horizontal (`1920×1080`)**       |    `≥ 64 px`     |      `≥ 36 px`      |     `≥ 32 px`      |         12–18 words          |
| **720p Horizontal (`1280×720`)**         |    `≥ 44 px`     |      `≥ 26 px`      |     `≥ 24 px`      |         12–16 words          |
| **480p SD (`854×480`)**                  |    `≥ 32 px`     |      `≥ 20 px`      |     `≥ 18 px`      |          8–12 words          |
| **Vertical Mobile (`1080×1920` `9:16`)** |    `≥ 72 px`     |      `≥ 48 px`      |     `≥ 44 px`      |          6–12 words          |

### Mandatory Visual Checks (on Contact Sheet)

- **Contrast**: `≥ 4.5:1` for text (add a dark scrim/pill behind captions over video or busy 3D renders) and `≥ 3:1` for UI/chart graphics.
- **Zero overflow or clipping**: no truncated headlines, no text touching frame edges, no overlapping labels or colliding SVG nodes.
- **Safe zones**: all titles, logos, and captions stay strictly inside the platform safe zones defined in `references/destinations-and-specs.md`.
- **Reading time**: about 3 words per second plus 0.5 to 1 s, and never under `1.5 s`.
