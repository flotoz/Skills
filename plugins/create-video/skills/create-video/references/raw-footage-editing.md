# Editing Raw Footage

Read this file to turn rushes, photos and a voice into a finished video: story,
cuts, transitions, figures, rhythm, any length or format. Single commands (trim,
silence, colour, subtitles) are in [`editing-and-audio.md`](./editing-and-audio.md);
clips, images and music to add are in [`media-sources.md`](./media-sources.md).
Durations below are starting points from editing practice, not platform rules.

## Contents

1. [Work in this order](#1-work-in-this-order)
2. [Pick the kind of video](#2-pick-the-kind-of-video)
3. [Length and format](#3-length-and-format)
4. [Story and argument](#4-story-and-argument)
5. [Cuts and transitions](#5-cuts-and-transitions)
6. [Show the figures](#6-show-the-figures)
7. [Assemble with `edit.json`](#7-assemble-with-editjson)
8. [Cut to music](#8-cut-to-music)
9. [One shoot, several versions](#9-one-shoot-several-versions)
10. [Editor's review](#10-editors-review)

## 1. Work in This Order

Structure first, polish last: music, colour and effects on a weak cut are lost work.
The paper edit and `edit.json` replace `video-plan.json`, its boards and its HTML preview. Files not
attached: ask for their folder and the questions of step 2 in the same message.

1. **Log.** `ffprobe` every file. One contact sheet per clip, word-level transcript of
   every voice (`scripts/transcribe.py`, [`editing-and-audio.md`](./editing-and-audio.md) section 7). Write a list: file, time, what happens, quality, usable or not. Look at
   the pictures before judging a clip by its name. No transcription tool: ask before installing one, and
   mark every time of the plan as provisional.
2. **Ask**, from what you saw, in the form of [`choose-direction.md`](./choose-direction.md), section 3 (four questions at most, lettered options).
   The **goal** options are the two to four kinds of section 2 that fit, said with their audience. Then **place**, **length** (section 3, confirmed once the
   footage is logged), and **material**: "you choose the moments" · some must stay · some people or passages must not appear. Stated as defaults:
   brand, music, the frame rate of the footage. No direction card: the paper edit plays that part.
3. **Paper edit.** The story as a table: beat, exact words or action, file and times,
   picture over it, reason. Show it and wait for a yes; when the user
   delegated the choices, show it with the preview instead. Say which beat has no footage,
   and offer to film it, find it or illustrate it. One short clip: put this draft in the message of step 2.
4. **Rough cut.** Only the voice, or only the action, in order. Judge it as a radio
   piece: is it clear with no picture? Show it when the video is over a minute.
5. **Fine cut.** Word-precise cuts, pictures over the voice, sound overlaps, figures.
6. **Polish.** Match shots before giving a look, then music, effects, captions last.
7. **Review** (section 10), then deliver with the edit file so that it can be changed.

Never change the meaning of what someone said: no answer moved to another question, no
sentence joined from two ideas. Offer instead the real answer elsewhere in the rushes, a new take, or a
card with the exact facts. Never present a stock or generated shot as the real event.

## 2. Pick the Kind of Video

| Kind                        | Spine             | Structure                                                 | Typical shot | What makes it work                                             |
| :-------------------------- | :---------------- | :-------------------------------------------------------- | :----------: | :------------------------------------------------------------- |
| Talking head, opinion       | Voice             | Tension, reason, proof, consequence                       |    2-5 s     | Best take only, punch-ins, proof on screen                     |
| Interview, testimonial      | Voice             | Problem, turning point, result, in the person's own words |    4-8 s     | L-cuts on the listener or the work; keep breaths               |
| Mini documentary            | Voice and place   | Question, characters, obstacle, answer                    |    4-10 s    | Establishing shot, natural sound, silence before a key line    |
| Tutorial, screen recording  | Task              | Result first, steps, frequent mistake, recap              |    3-10 s    | Zoom on the action, speed up waiting, one step per caption     |
| Product or brand promo      | Benefit           | Product in use, problem, proof, one next step             |    1-3 s     | Match cuts, detail shots, claims the user can prove            |
| Case study, business result | Figures           | Before, decision, after, how it was measured              |    3-6 s     | One figure per beat, real screens, source on screen            |
| Argument, video essay       | Voice             | Claim, best objection, evidence, verdict                  |    3-7 s     | Each claim gets a document, a figure or an example             |
| Vlog, travel                | Time              | Goal, attempt, surprise, arrival                          |    2-4 s     | Ambient sound, movement in the same direction, people          |
| Event recap                 | Music             | Arrival, energy, faces, high point, closing image         |    1-2 s     | Cuts on the beat, wide and close shots in turn                 |
| Trailer, teaser             | Question          | World, trouble, rise, cut to black, title                 |   0.5-3 s    | Accelerate, one real pause, never give the answer              |
| Before and after            | Same frame twice  | Before, work, after held longer                           |    2-5 s     | Same angle and light; wipe or match cut                        |
| Podcast or talk to shorts   | One complete idea | Strongest sentence, context, answer                       |    3-6 s     | A cut that is understood alone; no answer without its question |
| Photo story                 | Voice or music    | Wide, detail, person, result                              |    3-5 s     | Slow zoom toward the subject, no zoom on every photo           |
| Meme, comedy                | Surprise          | Setup, short pause, punchline, reaction                   |    1-3 s     | Leave the reaction; cut right after the laugh                  |

A wide shot, a medium and two details of the same action give enough choice to cut. When
the rushes lack them, list the missing shots for the user before inventing effects.

## 3. Length and Format

| Final length | Ideas               | Plan                                                     | Usual use                       |
| :----------- | :------------------ | :------------------------------------------------------- | :------------------------------ |
| 6-15 s       | 1 image or result   | Result, reason, end                                      | Teaser, loop, ad                |
| 15-30 s      | 1 idea, 1 proof     | Hook 2 s, proof, consequence                             | Short, reel, story              |
| 30-60 s      | 1 idea, 3 steps     | Hook 3 s, context 5 s, three steps, payoff               | Short, LinkedIn                 |
| 1-3 min      | 1 question, 3 parts | Hook, promise, three parts with a new question each, end | Explainer, testimonial, demo    |
| 3-8 min      | 1 story, 4-6 parts  | Cold open, stakes, parts of 45-90 s, high point, close   | YouTube, case study, tutorial   |
| 8-20 min     | 1 journey, chapters | Cold open, chapters, a change of energy every 2-3 min    | Documentary, essay, long lesson |

- Ask what the footage can hold, not only what the user wants: 40 s of good material makes
  a strong 40 s video and a weak 3 min one.
- **Vertical** (`shorts`): one subject, close shots, text in the middle third. **Horizontal**
  (`youtube`): width for two people, places, screens. **`square`/`portrait`**: feed posts.
- Horizontal rushes in a vertical video: crop on the subject (`focus`) when it fits; stack two
  crops for two people; use `blur` only when cropping loses the information.
- Platform limits change: open the platform's help page before the export. On YouTube, square
  or vertical uploads of up to 3 minutes are Shorts
  ([YouTube Help](https://support.google.com/youtube/answer/15424877), read 2026-12-24).

## 4. Story and Argument

Choose one line and write it on top of the paper edit:

- **Change**: who wanted what, what stopped them, what changed. For people and projects.
- **Question**: a question at the start, two wrong answers, the right one. For teaching.
- **Claim and proof**: claim, evidence, best objection, answer. Never skip the objection.
- **Problem, cost, solution, result**: for a product. The result must be measured.
- **Therefore / but**: join each beat to the next with "so" or "but". "And then" means that a
  beat can go.

The first seconds show the subject and the tension, not a logo or a greeting. Keep one
answer for the end. Emotion and story come before a perfect continuity: when two takes
compete, keep the one that is true, even with a small defect.

## 5. Cuts and Transitions

The straight cut is the default. An effect needs a reason: time, place, or idea changes.

| Technique            | Use it to                                            | In `edit.json`                                                                          |
| :------------------- | :--------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| Straight cut         | Continue                                             | nothing                                                                                 |
| J-cut                | Hear the next scene before seeing it                 | `audioLead: 0.4`                                                                        |
| L-cut                | Keep a voice over the next picture                   | `audioTail: 0.6`                                                                        |
| Cutaway (B-roll)     | Prove, or hide a cut in the voice                    | full-frame `overlays`, the voice continues                                              |
| Punch-in             | Stress a sentence, hide a jump cut                   | `zoom: [1.15, 1.15]`                                                                    |
| Slow push            | Build attention on a face or photo                   | `zoom: [1, 1.08]`                                                                       |
| Match cut            | Link two shapes, gestures or positions               | choose `in`/`out` and `focus` so that both subjects sit at one place                    |
| Speed change         | Shorten waiting (x2 to x8), stretch a gesture (x0.5) | `speed`; film at 60 fps or more, or add `"smooth": true` to invent the missing pictures |
| Speed ramp           | Arrive on a gesture                                  | `ramp: [4, 1]`, without the sound                                                       |
| Freeze frame         | Name a person, explain a detail                      | `hold: 1.5` on the last frame                                                           |
| Dissolve             | Time passes, memory                                  | `{"type": "fade", "duration": 0.6}`                                                     |
| Dip to black / white | Chapter ends / flash to a memory                     | `fadeblack` / `fadewhite`                                                               |
| Slide, wipe, push    | Lists, before and after, playful tone                | `slideleft`, `wipeleft`, `smoothleft`                                                   |
| Blur or zoom         | Energy, social montage                               | `hblur`, `zoomin`, 0.2-0.3 s                                                            |
| Accent on one moment | A beat, a surprise, a mistake                        | `effects`: `punch`, `shake`, `flash`, `glitch`                                          |
| Split screen, inset  | Compare, or react                                    | `overlays` with `box`                                                                   |

One family of effects per video, one direction of movement, and most cuts without effect.
Every `type` is a transition of FFmpeg `xfade`; try a new one in a preview.

Cut the voice between words, with 0.05 to 0.15 s of air, and leave a breath after a strong
sentence. Remove false starts and repeated takes, keep the last complete one.

## 6. Show the Figures

- One figure per beat, on the word that says it, then 1.5 to 2 s still to read it.
- Give the comparison with it: before and after, share of a whole, or a known size.
- Bars start at zero and share one scale. Unit and source on screen, or "illustrative".
- [`templates/overlay-metrics.html`](../templates/overlay-metrics.html) counts to a value and draws
  bars on a transparent page. Render it as `.mov` to keep the transparency, then lay it over:

  ```bash
  node "<skill-dir>/scripts/render_html_video.mjs" metric.html metric.mov --preset shorts --fps 30 --duration 4
  ```

- [`templates/overlay-callouts.html`](../templates/overlay-callouts.html) explains what is on the picture: circle,
  box, underline, arrow, label, lower third, spotlight on one area, and `hide` for private data. Take the
  positions from a still of the final framing. They do not follow a moving subject: hold the frame, or keep them short.
- Quotes and highlighted documents use the same route. A figure that
  carries the video deserves its own full-frame scene ([`professional-motion.md`](./professional-motion.md)).

## 7. Assemble with `edit.json`

```json
{
  "format": "shorts",
  "fps": 30,
  "clips": [
    {
      "src": "talk.mp4",
      "in": 12.4,
      "out": 15.1,
      "focus": [0.4, 0.5],
      "note": "hook"
    },
    { "src": "factory.mp4", "in": 3, "until": 5.2, "speed": 2, "volume": 0.2 },
    {
      "src": "talk.mp4",
      "in": 31,
      "out": 36.5,
      "audioLead": 0.4,
      "zoom": [1.15, 1.15]
    },
    {
      "src": "team.jpg",
      "until": 14,
      "zoom": [1, 1.08],
      "transition": { "type": "fade", "duration": 0.4 }
    }
  ],
  "overlays": [
    { "src": "metric.mov", "clip": 3, "at": 0.8, "duration": 4 },
    {
      "src": "logo.png",
      "at": 11,
      "duration": 3,
      "box": [0.7, 0.05, 0.2, 0.1],
      "fit": "contain",
      "fade": 0.2
    }
  ],
  "music": { "src": "bed.mp3", "volume": 0.3 },
  "sfx": [{ "src": "hit.wav", "at": 6, "volume": 0.4 }],
  "captions": "captions.ass"
}
```

```bash
node "<skill-dir>/scripts/assemble_edit.mjs" edit.json --check
node "<skill-dir>/scripts/assemble_edit.mjs" edit.json preview.mp4 --preview
node "<skill-dir>/scripts/assemble_edit.mjs" edit.json final.mp4
```

- `in` and `out` are times in the source; `until` is a time in the final video, for a cut on a beat
  or on a word. A transition overlaps the two shots, so it shortens the total, and it fades both
  sounds: leave silence as long as the transition after the last word.
- `fit`: `crop` (default), `contain`, `blur`. `focus`: the point to keep, from 0 to 1. `filter`: any
  FFmpeg video filter, to match a shot. `format`: `youtube`, `shorts`, `portrait`, `square`, `cinema`.
- `--check` needs every file to exist: render the overlays first, or leave them out of a draft.
- A voice stays, slower or faster, between x0.5 and x2 and is dropped outside: keep slow motion away from speech.
- `effects`: `[{ "type": "punch", "at": 0.6, "duration": 0.4, "amount": 1 }]`, `at` in seconds from the start of the
  shot. One accent on the moment that deserves it, with its sound; never more than 3 flashes per second.
- `stabilize: true` calms a shaky shot (it crops a little). `denoise: true` lowers a steady noise such as a fan.
- An overlay takes `enter` (`left`, `right`, `top`, `bottom`) and, over a green or blue screen, `key: "#00ff00"`: read
  the colour on the picture, no two screens are the same green. A speaker filmed on green: the new set is the
  clip, the speaker is a keyed overlay, and the same file in `sfx` gives the voice.
- `overlays` and `sfx`: with `"clip": 3`, `at` counts from the start of the third clip and follows it when the
  edit changes. Without `clip`, `at` is a time in the final video.
- An overlay is silent: to hear the oven of a cutaway, add the same file to `sfx` with `in` and `duration`.
  Put `"ambience": true` on a clip without speech, or its sound lowers the music as a voice would.
- `fps`: the frame rate of most of the footage (25 is common in Europe), 30 when it is mixed.
- An `audioTail` over a clip where someone speaks mixes two voices: check that one is silent.
- Add `words` (`[{ "word", "start", "end" }]`, source times) to a clip and the check warns when a
  cut falls inside a word.
- It fades each sound edge, lowers the music under voices, and masters to -14 LUFS. It writes
  captions last, on top of everything, and never touches the sources. Caption times are those of
  the **final** video: write them from the printed timeline, or transcribe the preview.
- Captions need libass: without it in the system FFmpeg, the script uses the pinned `ffmpeg-static`. The other way is
  a transparent caption page rendered as `.mov`.
- Phone footage in HDR gives a warning: convert it to SDR first, or the colours look flat.
- The sound is mixed in memory: assemble a film longer than about 20 minutes in chapters.
- Not done here: removing a background without a green screen, following a face or an object, text behind a
  person, retouching. Say so, and name an editor that does it (CapCut, DaVinci Resolve): on the whole take
  **before** the edit, so that the times stay true. Music from the CapCut
  library is licensed for limited uses: read [its terms](https://www.capcut.com/clause/material-license-agreement)
  before a video leaves CapCut or TikTok.
- For a user who wants to go on in Premiere, Resolve or CapCut, hand over the edit file, the
  separate overlays and the printed timeline. No project file for these editors is exported.

## 8. Cut to Music

```bash
node "<skill-dir>/scripts/find_beats.mjs" bed.mp3 --every 4
```

It prints the tempo and the time of each beat. Use them as `until` values. Cut on every
4th beat at first, every 2nd when the energy rises, every beat for a short burst, and hold
one shot through a full bar as a rest. Put the best shot on the strongest entry of the music.
It assumes a steady tempo and can lock half a beat off: check three cuts against the sound
of the preview, and shift them all if needed. Never move a word to reach a beat.

## 9. One Shoot, Several Versions

Edit the longest version first, then derive each one from its best moment. Do not only crop it:
a short gets a new hook, tighter shots and larger text.

| From a 5 min horizontal video | Change                                                   |
| :---------------------------- | :------------------------------------------------------- |
| 45 s vertical                 | One idea, `focus` per clip, new first sentence, captions |
| 15 s teaser                   | The question and the best image, no answer               |
| 60 s portrait, muted feed     | Figures and captions carry the meaning alone             |
| 10 s loop                     | Last frame leads back to the first                       |

## 10. Editor's Review

Watch the preview through a contact sheet of every cut (one frame before, one after) and
measure the sound. You cannot hear it: say so.

1. Does the first shot give a reason to stay? Can the first 3 seconds go?
2. Is there a beat that nobody would miss? Remove it.
3. Is every cut between words, and does every picture prove its sentence?
4. Two similar shots in a row, a jump in position, a flash, a black frame?
5. Do figures stay long enough, with unit and source?
6. Are voices clear over the music? Same level from one shot to the next?
7. Are the rights noted for every added clip, image and sound?
8. Does the video still say what the people on screen meant?

Fix, render again, three rounds at most, then show the result with what remains weak.
