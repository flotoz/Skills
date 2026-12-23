# Professional Motion: Serious Films That Do Not Look Like Cartoons

Read this file when the register is **professional** (the default for business,
technical, data, product, institutional and B2B subjects), and whenever the user
says serious, premium, advanced, "comme une vraie animation pro", or "not
childish".

## Contents

1. [What makes a film look amateur](#1-what-makes-a-film-look-amateur)
2. [Directions](#2-directions)
3. [Turn the idea into a visual system](#3-turn-the-idea-into-a-visual-system)
4. [Studio render on a local engine](#4-studio-render-on-a-local-engine)
5. [Type and sound](#5-type-and-sound)
6. [Studio review](#6-studio-review)

## 1. What Makes a Film Look Amateur

| Symptom                                            | Do instead                                                                  |
| :------------------------------------------------- | :-------------------------------------------------------------------------- |
| Mascots, faces on objects, a villain for a problem | Show the real thing, the process or the data; no face, no speech bubble     |
| People drawn in SVG                                | No people. With a native image tool: realistic people, or hands and places  |
| Outlines, flat fills, five bright colours          | Light and material; neutrals plus **one** accent that always means the same |
| Fixed camera, elements that fade in                | One motivated camera move per shot; things transform instead of appearing   |
| Every shot framed the same, title above a block    | Alternate scales: detail, whole, detail                                     |
| Bounce, wobble, confetti, rays, glow everywhere    | Long eased moves that settle; one strong effect in the whole film           |
| A sentence on screen that repeats the picture      | A few words; the picture proves them                                        |

## 2. Directions

Choose the boards among these instead of the illustrated catalog. They must differ in
how the subject is filmed, not only in colour.

| Direction               | What is filmed                                        | Suits                          | Engine                                               |
| :---------------------- | :---------------------------------------------------- | :----------------------------- | :--------------------------------------------------- |
| **Data sculpture**      | Quantities as physical matter in a dark studio        | Figures, processes, comparison | `templates/style-studio-film.html`, Blender          |
| **Product film**        | The real interface or object, macro to wide, on a set | Launches, features             | Captures on planes in Three.js or Blender            |
| **Technical blueprint** | Exploded view, section, fine lines and callouts       | Architecture, hardware, how-to | SVG or Three.js lines, Blender                       |
| **Editorial type**      | Typography, grid and rhythm carry everything          | Opinions, manifestos, quotes   | HTML, Remotion                                       |
| **Documentary**         | Real footage, archives, maps, sourced documents       | Investigations, reports        | FFmpeg edit, HTML for maps                           |
| **Cinematic realism**   | Real places, hands, textures in natural light         | Brand, emotion, trailers       | Native or approved image/video generation, never SVG |

Say what the engine cannot do. A local engine gives no credible human being.

## 3. Turn the Idea Into a Visual System

A professional film needs a thesis you can see. Fill this in before any scene:

```text
Idea:      <the one sentence to remember>
Object:    <one object or material that stands for it>
Encoding:  <what length, height, colour and movement mean>
Event:     <the transformation that proves the idea, seen in one shot>
```

Example: "coding faster barely shortens delivery". Object: a row of 35 slabs, one per
hour. Encoding: the length of the row is time, amber is coding. Event: the amber
slabs collapse, and the row barely gets shorter.

- Encodings are exact: compute positions and sizes from the sourced figures. If a
  shot is only illustrative, give it no number, or label it.
- Keep the same object from first to last shot; only its state and the camera change.
- Structure without characters: question, scale, event, consequence, opening.
- A claim that the source does not measure ("it changed everything") gets no figure
  and no before/after picture. Tell the user.

An article or a report to turn into a film is a creative brief: make the 3 pitches of
[`story-and-boards.md`](./story-and-boards.md), each with another object or event,
in this form:

```text
A. <Title> (<tone>)
   Object: … | Size, colour and movement mean: …
   0–3 s hook: … | … | event: … | ending: …
   Last line on screen: "…"
```

Then the 3 boards show the hook, the event and the ending of the **chosen** pitch, with
its object and encoding unchanged. Vary the direction of section 2, the material and
light, and the camera.

## 4. Studio Render on a Local Engine

[`templates/style-studio-film.html`](../templates/style-studio-film.html) is a
WebGL2 renderer without dependencies. It averages 32 renders per frame, which
gives true depth of field, soft shadows, reflections and motion blur. Write only
`scene(ms)` (boxes, camera, light) and the type; leave the renderer alone.

- It draws bevelled boxes: bars, slabs, tiles, screens, walls, thin lines on the
  floor. Other shapes need Three.js or Blender; do not fake them with boxes.
- `scene(ms)` depends on `ms` only: no clock, no random numbers.
- Allow 1 to 1.5 s per 1080p frame on an integrated GPU, so about 20 min for 30 s,
  and far more without a GPU. Time one frame, announce the duration, and run the
  render in the background. Use `SAMPLES = 8` for contact sheets, 32 for the film.
- The renderer defaults to 60 fps: always pass `--fps 30`, equal to `FPS` in the template, or the time
  doubles and motion blur mixes two shots at each cut:

  ```bash
  node "<skill-dir>/scripts/render_html_video.mjs" film.html film.mp4 --preset 1080p --fps 30 --duration 30
  ```

- `focus` is the distance from the camera to the subject. A blurred subject means a
  wrong `focus`, or an `aperture` too large.
- Light from the side or three-quarters, not from behind the subject: the faces
  that the camera sees must not be black. An accent on a large lit face turns yellow:
  darken its colour.
- Several shots: pick the camera from `ms` inside `scene`. Place each cut half a frame
  early, at `(frame - 0.5) / FPS` seconds, or motion blur mixes the two shots.

With Blender, get the same result with Cycles, an area light, a depth of field
and motion blur enabled ([`3d-animation-and-sheets.md`](./3d-animation-and-sheets.md)).

## 5. Type and Sound

- One family, or two with fixed roles. Three sizes: statement, label, source. The
  key figure is at least four times the label size.
- Text sits on calm background, never over the subject. Reserve that space when you
  frame the shot, not afterwards. Pin labels to objects with `toScreen`.
- Reveal lines from behind a mask in 0.6 to 0.8 s; no typewriter, no bounce. Leave
  each text on screen for its reading time (about 3 words per second) plus 1 s.
- Sound: a low, sparse bed, and one precise sound per visible event, on its frame.
  Without a licensed track, synthesise pads, sub hits and ticks into a WAV file
  with a short script. No jingle. The renderer writes silent video, so add the sound after:

  ```bash
  ffmpeg -i silent.mp4 -i sound.wav -c:v copy -af loudnorm=I=-14:TP=-1.5 -ar 48000 -c:a aac -b:a 192k -shortest final.mp4
  ```

## 6. Studio Review

Do this on the contact sheet, then on frames taken in the middle of the fastest
moves. Look at the pictures, not at the code. If the user rejected a first film, keep its facts and drop its object,
story and look. Fix every "no" before you deliver:

1. Without the text, does one frame per shot still say what happens?
2. Could any frame be from a children's book, a slide deck or a template? Redo it.
3. Is the subject sharp, lit, whole or deliberately cropped, and clear of the text?
4. Do two shots in a row have the same framing? Change the scale or the angle.
5. Is something moving or changing in every second, without anything moving for nothing?
6. Does the accent colour keep one meaning?
7. Does every size and position match its figure and its source?

Tell the user what you changed after this review, and what remains below studio
level.
