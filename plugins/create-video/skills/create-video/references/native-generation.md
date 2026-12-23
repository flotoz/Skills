# Agent-Native Image & Video Generation

When the host agent can generate images or video itself, its model is the
renderer and this skill is the director: brief, consistency, approval, assembly.

## 1. Detect the Capability

Look at the tools actually exposed in this session. **Never infer them from the
product name**: the same agent (Gemini, Codex, ChatGPT…) may offer images only,
both, or neither depending on client, plan and region.

- **Native**: a generation tool built into the host, needing no API key and no
  separate account. A user-installed connector, MCP server or CLI that calls
  another provider is **external**: use the approval gate in
  [`generative-and-storyboard.md`](./generative-and-storyboard.md).
- Read the tool's own schema for reference images, start/end frame, ratio,
  resolution, clip length and audio. Unknown limit = say so and test it on the
  first shot; never promise it.

| Available natively | Route                                                                                                                                                                                                                                                         |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Image + video      | Native sheet → native keyframes → native image-to-video → FFmpeg assembly                                                                                                                                                                                     |
| Video only         | One native test shot as the approval reference, then the other shots with the same bible                                                                                                                                                                      |
| Image only         | Native sheet → native keyframes → local motion (FFmpeg pan/zoom, or HTML parallax on separately generated layers). Tell the user this is camera/layer motion, not character motion; offer external image-to-video only as an opt-in through the approval gate |
| Neither            | Local engines in [`engines.md`](./engines.md)                                                                                                                                                                                                                 |

- **User files**: native tools upload what you pass them. Before sending a file
  from the user's machine (photo, footage, logo) as a reference, name it, say it
  goes to the host provider, and wait for a yes. Pointing to the file is not
  that yes; an upload the user has already agreed to is.

## 2. When Local Engines Still Win

- Readable text, code, UI, data charts, equations, logos: HTML/SVG, Remotion or
  Manim, composited over native footage.
- Exact geometry: usable `.glb` meshes, or sprite sheets with exact angles and
  transparent cells.
- Editing existing footage: FFmpeg and the CLI editors.
- The user named an engine, or asked for local/offline work: native tools run
  on the host provider's servers, so they are not local.

## 3. Load or Write the Production Bible

A bible is a folder in the user's project, `video-bibles/<name>/`, holding
`bible.json` and its reference sheet. It keeps the same characters and world from
one video to the next.

1. **Look in `video-bibles/` first**, before asking style questions. If one
   matches the request (same character, series or "like last time"), reuse it and
   say which one. If several could match, ask. Never fall back silently to a new
   look when the user expects a known character.
2. **Print it** and paste the output word for word in every prompt:

   ```bash
   node scripts/production_bible.mjs prompt video-bibles/garden-robot
   ```

   It also prints the sheet's path. If it fails because the text or the sheet
   changed since the approval, stop, compare both and tell the user what differs.
   Offer to restore the approved version or to approve a new sheet in a new
   folder; never re-approve it yourself.

   On success the look is settled, so make no new sheet. Generate the keyframes
   in the ratio asked (or a stated default), then show **all** of them in one
   message with the shot count, the total seconds including up to 2 retries per
   shot, and the remaining questions. Wait for a go-ahead before any clip; the
   unattended exception is in section 4.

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
right, not the image's, so they hold from every angle. With no character, describe the main subject or
place there. What belongs to one video (ratio, resolution, fps, story, weather,
time of day) goes in `video-plan.json` and the shot prompts, not in the bible.
Copy the printed text to the plan's `styleAnchor`.

## 4. Approve the Sheet First

1. Generate **one reference sheet**: each character (front, 3/4, side, back, two
   expressions), the main set, and palette swatches. No labels in the pixels.
   A named style, even
   broad ("painterly"), counts as locked. With no style at all, generate 3 style variants of the same hero in the same
   set instead and let the user pick.
2. Inspect it against the bible, fix mismatches, save it in the bible folder,
   then show it.
3. **Stop for approval.** Ask the remaining questions in this same message; ask
   before the sheet only if the answer would change it. State the shot count and total seconds to generate, with up to 2 retries per shot,
   since native clips consume the user's plan quota. With no user present,
   deliver the sheet and keyframes and generate no clip, unless an approved bible
   exists **and** the request itself authorizes a number of clips or seconds. If a
   draft is already waiting for approval, remind the user instead of making another. Retries count in the authorized
   number; when it runs out, deliver the keyframes and accepted clips and name the
   missing shots, never assemble a rejected clip.
4. **Only after the user's yes**, lock the bible and its sheet:

   ```bash
   node scripts/production_bible.mjs approve video-bibles/garden-robot
   ```

   Tell the user where the folder is and that it can be reused. A later change to
   a character, the world or the style means a new sheet and a new approval, in a
   new folder (`garden-robot-2`) so earlier videos keep theirs.

## 5. Generate Each Shot

- Generate one keyframe per shot from the approved sheet and check it against
  the sheet yourself; show the user a keyframe that departs from it, or all of them when reusing a
  bible (section 3).
- Pass the approved sheet as a **reference image on every call**, and the
  shot's keyframe as start frame. If the tool takes no image input,
  repeat the bible verbatim and warn that identity may drift.
- Prompt = full bible (never "same as before") + shot size and angle, one
  action, one camera move, start and end state, duration, sound.
- Request the target ratio at generation time; cropping later loses framing.
- Generate shot 1 alone, run the drift check below, then do the rest.

### Drift check (every clip, before assembly)

```bash
node scripts/check_drift.mjs --sheet video-bibles/garden-robot/sheet.png --out-dir drift shot-1.mp4 shot-2.mp4
```

It writes one `<clip>-drift.png` per clip: the sheet on top, 4 frames from start
to end below (`--frames 2..6`). It gives no score: **open every board** and
compare each frame with the bible, line by line.

- **Reject**: a CONTINUITY item changed; the hero's face, proportions, outfit or
  distinctive mark differs; a prop appears, vanishes or swaps hands; an EXCLUDE
  item shows up.
- **Accept**: differences explained by the angle, pose, expression or the shot's
  planned light.
- A detail hidden or too small in the frame is "not verifiable", not a pass:
  zoom on that frame.

Regenerate a rejected shot from the sheet, never from the drifted clip, and name
the drifted detail in the new prompt. If the user has not approved a generation
budget that covers retries, ask first. After 2 failed retries, simplify the action
or show the user the board and the options. In the final report, name any drift
you kept. If you cannot view images, say the check was not done and hand the
boards to the user.

## 6. Assemble and Report Honestly

- Run `ffprobe` on every clip: the delivered size, fps and duration count, not
  the requested ones. Normalize them before concatenation.
- If the tool caps below the target, tell the user before generating; upscale
  with FFmpeg only as a disclosed upscale, never as native resolution.
- Add titles, captions, music and loudness in post, then run the usual check
  and verify steps.
- In the plan, use engine `genai-i2v` or `genai-t2v` (`hybrid` for native
  stills with local motion) with `agentNative: true`
  and `estimatedCostUsd: 0`. A scene that sets its own generative engine needs its
  own `agentNative: true`; leave it out on external scenes so approval is required. If the tool shows a price or paid credits, put the
  real cost and obtain approval (`apiApproved: true`).
