# Agent-Native Image & Video Generation

When the host agent can generate images or video itself, its model is the
renderer and this skill is the director: brief, consistency, approval, assembly.

## Contents

1. [Detect the capability](#1-detect-the-capability)
2. [When local engines still win](#2-when-local-engines-still-win)
3. [Load or write the production bible](#3-load-or-write-the-production-bible)
4. [Approve the sheet first](#4-approve-the-sheet-first)
5. [Generate the keyframes](#5-generate-the-keyframes)
6. [Animate the keyframes locally](#6-animate-the-keyframes-locally)
7. [Generate native clips](#7-generate-native-clips)
8. [Assemble and report honestly](#8-assemble-and-report-honestly)

`<skill-dir>` is the folder holding this skill's `SKILL.md`. Run the commands
from the user's project, so that `video-bibles/` and the outputs land there.

## 1. Detect the Capability

Look at the tools actually exposed in this session. **Never infer them from the
product name**: they depend on client, plan and region. Expect an image tool
without a video tool: that is the usual case.

| Available natively | Route                                                          |
| :----------------- | :------------------------------------------------------------- |
| Image only         | Sheet → keyframes → local motion (section 6)                   |
| Image + video      | Sheet → keyframes → native clips (section 7)                   |
| Video only         | One approved test shot as the reference, then the other shots  |
| Neither            | Local engines in [`engines.md`](./engines.md); skip this guide |

- **Native** means built into the host, with no API key and no separate account.
  A connector, MCP server or CLI that calls another provider is **external**:
  use the approval gate in
  [`generative-and-storyboard.md`](./generative-and-storyboard.md). If the native
  tool fails or runs out of quota, say so; never switch to a paid API on your own.
- Read the tool's schema for reference images, start frame, ratio, size, clip
  length and audio. Many built-in tools have no size setting. Unknown limit = say
  so and measure the first result; never promise it.
- **User files**: native tools upload what you pass them. Before sending a file
  from the user's machine (photo, footage, logo) as a reference, name it, say it
  goes to the host provider, and wait for a yes. Pointing to the file is not that
  yes; an upload the user has already agreed to is.

## 2. When Local Engines Still Win

- Readable text, code, UI, data charts, equations, logos: HTML/SVG, Remotion or
  Manim, composited over native visuals.
- Exact geometry: usable `.glb` meshes, or sprite sheets with exact angles and
  transparent cells.
- Editing existing footage: FFmpeg and the CLI editors.
- The user named an engine, or asked for local/offline work: native tools run on
  the host provider's servers, so they are not local.

## 3. Load or Write the Production Bible

A bible is a folder in the user's project, `video-bibles/<name>/`, holding
`bible.json` and its reference sheet. It keeps the same characters and world from
one video to the next.

1. **Look in `video-bibles/` first**, before asking style questions. If one
   matches the request (same character, series or "like last time"), reuse it and
   say which one. If several could match, ask. Never fall back silently to a new
   look when the user expects a known character.
2. **Print it**:

   ```bash
   node "<skill-dir>/scripts/production_bible.mjs" prompt video-bibles/garden-robot
   ```

   It prints the bible text and the sheet's path. If it fails because the text or
   the sheet changed since the approval, stop, compare both and tell the user what
   differs. Offer to restore the approved version or to approve a new sheet in a
   new folder; never re-approve it yourself.

   On success the look is settled, so make no new sheet. Say how many images you are
   about to generate, then generate the keyframes
   (section 5), then show **all** of them in one message with the remaining
   questions and the cost of what is left (section 4, step 3). Wait for a go-ahead
   before any native clip or final render.

3. **No match: write a new one.** Fill every field before the first generation and
   propose concrete values for what the user left open. Use `prompt … --draft` for
   the sheet's own prompt.

```json
{
  "name": "Garden robot",
  "characters": [
    {
      "name": "Pip",
      "description": "age/species, silhouette, proportions, face, hair, outfit and materials, colors (hex), props, distinctive marks, default posture and expression"
    }
  ],
  "world": "place, era, architecture, scale, recurring objects",
  "style": "medium, line/texture, level of detail, reference era (no living artist)",
  "lightAndColor": "key direction, contrast, 4–6 hex palette",
  "camera": "lens, depth of field, height, movement vocabulary",
  "continuity": "what must never change between shots",
  "exclude": "text, captions, watermark, logos, extra characters, extra limbs",
  "sheet": "sheet.png"
}
```

List every recurring character, and place marks on the character's own left or
right, not the image's, so they hold from every angle. With no character, describe
the main subject or place there. What belongs to one video (ratio, resolution,
fps, story, weather, time of day) goes in `video-plan.json` and the shot prompts,
not in the bible. Copy the printed text to the plan's `styleAnchor`.

## 4. Approve the Sheet First

Creator video or explainer: its contact sheet, with two or three native pictures in place, is the
reference sheet. Ask for one approval, not two.

1. Say how many images come before the approval, then generate **one reference
   sheet**: each character (front, 3/4, side, back, two expressions), the main set,
   and palette swatches. No labels in the pixels. A named style, even broad
   ("painterly"), counts as locked, and so does the style of
   the card. When 3 boards are due ([`choose-direction.md`](./choose-direction.md), section 5), generate 3 style variants
   of the same hero in the same set instead and let the user pick.
2. Inspect it against the bible, fix mismatches, copy it into the bible folder,
   then show it with the shot list. Write `video-plan.json` after the approval.
3. **Stop for approval.** The questions and the card came first; ask here only what the pictures raise. State what is left to generate, depth layers and retries included (up to 2 per
   shot, layers sharing them): the number of **images**, and for
   native clips their number and total seconds. Both consume the user's plan quota,
   and one image can cost several times a text reply.
4. **Only after the user's yes**, lock the bible and its sheet:

   ```bash
   node "<skill-dir>/scripts/production_bible.mjs" approve video-bibles/garden-robot
   ```

   Tell the user where the folder is and that it can be reused. A later change to a
   character, the world or the style means a new sheet and a new approval, in a new
   folder (`garden-robot-2`) so earlier videos keep theirs.

**No user present**: deliver the sheet and keyframes, and stop there. Finish the
video only with an already approved bible, and generate native clips only if the
request itself authorizes a number of clips or seconds. Retries count in that
number; when it runs out, deliver the keyframes and accepted clips and name the
missing shots. If a draft is already waiting for approval, remind the user instead
of making another.

## 5. Generate the Keyframes

- **Attach the sheet for real.** Naming its path in the prompt attaches nothing.
  Use the tool's reference input; if it only sees images already in the
  conversation, open the sheet with the agent's image viewer first. Do this again
  in every new session.
- **Prompt with the sheet attached**: the shot (size, angle, one action, setting),
  then the CHARACTER, STYLE, CONTINUITY and EXCLUDE lines of the bible word for
  word, plus WORLD when the sheet does not show the set. Add nothing the bible or the story does not call for. If identity drifts,
  or if the tool takes no reference image, paste the whole bible text and warn that
  identity may drift.
- **Keep out what will move**: no falling snow, rain, dust or sparks in the image
  when they are added in motion later; painted flakes stay frozen on screen. For a
  native clip, draw the shot's opening state.
- One image per call. Ask for the video's ratio with the subject away from the
  edges, then **measure** the file with `ffprobe`: the tool may ignore the ratio.
  Crop if the subject survives it, otherwise regenerate. Tell the user when a
  keyframe is smaller than the output and will be upscaled.
- **Copy every kept image into the project** (for example
  `renders/<video>/keyframes/shot-1.png`). Built-in tools often save in their own
  folder, which a plan or a later session will not find.
- Compare each keyframe with the sheet yourself, using the reject and accept rules
  of section 7. Show the user a keyframe that departs from it, or all of them when
  reusing a bible.

## 6. Animate the Keyframes Locally

The usual route, when there is no native video tool. Say early and plainly that
this is camera and layer motion: the character does not walk or talk within a shot.
Offer an external image-to-video service only as an opt-in through the approval
gate.

- **Direct for stills**: many short shots (2–4 s) with a new pose, size or angle
  each time. The story moves in the cuts. For a key gesture, generate two poses of
  the same framing and cut between them.
- **One eased camera move per shot**, varied from shot to shot and motivated by the
  action. This push-in lasts 3 s at 24 fps (72 frames; `71` is the last index); the
  large scale first avoids zoom jitter:

  ```bash
  ffmpeg -i shot-1.png -vf "scale=7680:4320:force_original_aspect_ratio=increase,crop=7680:4320,zoompan=z='1+0.1*(1-cos(PI*on/71))/2':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=72:s=1920x1080:fps=24,format=yuv420p" -frames:v 72 -c:v libx264 -crf 18 shot-1.mp4
  ```

- **Depth on the two or three strongest shots**: generate the set without the
  character, and the character alone on a flat color absent from its palette. Key it
  out (`colorkey`), check the edges, then move the layers at different speeds in an
  HTML scene rendered with `render_html_video.mjs`.
- **Life**: add snow, rain, dust, light or water in the HTML scene, driven by `window.__setVideoTime`, or as
  scrolling transparent layers with FFmpeg `overlay` when no browser is available. Sound on the cuts helps more
  than extra motion, but only promise what you can source: user files, licensed
  audio, or simple FFmpeg-made ambience such as wind. Say so when it is the latter.
- Check a contact sheet of the motion yourself before the full render, FFmpeg
  shots included. The user need not approve it again.

## 7. Generate Native Clips

Only when the session exposes a video tool, and only after the go-ahead.

- Use the shot's keyframe as start frame. Attach the sheet too if the tool accepts
  both; some accept only one, and then the keyframe wins.
- Prompt: one action, one camera move, start and end state, duration, sound, then the CHARACTER, CONTINUITY and EXCLUDE lines word for word.
- Generate shot 1 alone, run the drift check, then do the rest.

### Drift check (every native clip, before assembly)

```bash
node "<skill-dir>/scripts/check_drift.mjs" --sheet video-bibles/garden-robot/sheet.png --out-dir drift shot-1.mp4 shot-2.mp4
```

It writes one `<clip>-drift.png` per clip: the sheet on top, 4 frames from start
to end below (`--frames 2..6`). It gives no score: **open every board** and compare
each frame with the bible, line by line.

- **Reject**: a CONTINUITY item changed; a character's face, proportions, outfit or
  distinctive mark differs; a prop appears, vanishes or swaps hands; an EXCLUDE
  item shows up.
- **Accept**: differences explained by the angle, pose, expression or the shot's
  planned light.
- A detail hidden or too small in the frame is "not verifiable", not a pass: zoom
  on that frame.

Regenerate a rejected shot from the sheet, never from the drifted clip, and name
the drifted detail in the new prompt. If the user has not approved a generation
budget that covers retries, ask first. After 2 failed retries, simplify the action
or show the user the board and the options. Never assemble a rejected clip without
telling the user. If you cannot view images, say the check was not done and hand
the boards to the user.

## 8. Assemble and Report Honestly

- Run `ffprobe` on every clip: the delivered size, fps and duration count, not the
  requested ones. Normalize them before concatenation.
- If the tool caps below the target, tell the user before generating; upscale only
  as a disclosed upscale, never as native resolution.
- Add titles, captions, music and loudness in post, then run the usual check and
  verify steps.
- In the plan, use engine `hybrid` for native stills with local motion, `genai-i2v`
  or `genai-t2v` for native clips, with `agentNative: true` and
  `estimatedCostUsd: 0`. A scene that sets its own generative engine needs its own
  `agentNative: true`; leave it out on external scenes so approval is required. If
  the tool shows a price or paid credits, put the real cost and obtain approval
  (`apiApproved: true`).
