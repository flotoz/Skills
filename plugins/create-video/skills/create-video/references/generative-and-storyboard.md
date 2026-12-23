# Generative Video & Storyboard Reference

Sections 1, 3 and 5 apply to every generative model; 2 and 4 are for external
models only. If the host agent has a
built-in image or video tool, follow
[`native-generation.md`](./native-generation.md) first. Use an **external** model
only when neither native generation, real footage nor code-rendered HTML/SVG can
communicate the scene.

## 1. Storyboard-First & 6-Role Review Gate

Before generating any clip, review `video-plan.json` through six short lenses:

1. **Writer**: Is the hook sharp in the first 3 seconds? One core claim per video.
2. **Director**: Does every shot earn its seconds? Cut redundant transitions.
3. **Art Director**: Are palette, typography, lighting, and tone locked in a single style block?
4. **Cinematographer**: Are framing, camera movement, and axis continuity specified (one movement per 5 s shot)?
5. **Motion / VFX**: Are text overlays kept in HTML/FFmpeg rather than baked into diffusion pixels?
6. **Sound**: Does pacing leave breathing room for narration, SFX accents, and silence?

## 2. The 3×3 Consistency Keyframe Grid

Multi-shot text-to-video drifts in character appearance, lighting, and lens style.
With an **external** model, fix consistency **before** invoking image-to-video
(native tools use a reference sheet and full-size keyframes instead):

1. Write a locked **style anchor** (lighting, lens, palette, texture, aspect ratio, negative constraints such as "no text, no watermark, no logos").
2. Generate **one single 3×3 contact-sheet image** containing all 9 sequential keyframes (or 2×2 for 4 shots) sharing the exact same subject and palette.
3. Slice the grid into individual keyframe images (removing grid borders).
4. Feed each sliced keyframe as the start frame (`image-to-video`) with a single, restrained camera/subject motion prompt (4–8 s per shot).
5. Trim dead lead-in/lead-out frames and assemble the sequence in FFmpeg, adding all typography, captions, and audio in post-production.

## 3. Prompt Formula for Video Shots

Keep prompts concrete and physical — avoid vague buzzwords ("cinematic masterpiece").

```text
[Shot size & angle] of [subject & action], [setting & time of day],
[lighting & color palette], [single camera move], [lens/depth of field],
[motion pace]. No on-screen text, no watermark.
```

Example:

> Medium wide eye-level shot of a woodworker aligning a brass-trimmed oak jig on a sunlit workbench, warm morning window light, deep charcoal shadows and amber wood tones, slow lateral dolly left, 35 mm shallow depth of field, calm steady motion. No on-screen text, no watermark.

## 4. Mandatory Cost & Approval Gate

Before executing **any** paid or external image/video/audio API call:

1. List the provider, model name, shot count, duration per shot, resolution, and **estimated total cost in USD**.
2. State exactly what data (prompts, reference images, audio) will leave the machine.
3. Wait for explicit human approval (`yes` / `proceed`).
4. Verify API keys come strictly from environment variables (never hardcoded or echoed).
5. Save generated assets with a lightweight manifest noting prompt, model, seed (if supported), date, and generation status.

## 5. Provenance & Ethics

- Label AI-generated photorealistic clips clearly when publishing to audiences.
- Never clone a real person's voice or face without explicit, documented consent.
- Check provider terms for commercial usage rights and watermark requirements before publishing.
