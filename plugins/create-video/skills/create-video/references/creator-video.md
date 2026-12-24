# Creator Video: a Presenter, Illustrations and Clips

Read this file for a YouTube or TikTok style explainer: someone talks, and pictures,
interfaces or clips take over while the voice goes on. Also for "avatar qui raconte",
"style YouTubeur" and talking-head edits. Hooks, long films, data and sources, with or
without a face: [`explainer-video.md`](./explainer-video.md).

**Turns**, in place of the story pitches and the 3 boards:

1. Questions, with who talks first, vertical or horizontal, and what "clips" means (the user's, made for the
   video, or licensed). A short draft script may come with them.
2. The script with its visual intentions. Check every claim, and tell the user when the
   premise is only partly true.
3. One contact sheet. Render after the yes, or at once if the choices were delegated.

The drawn presenter is allowed here, also on a professional subject.

## Contents

1. [Choose who talks](#1-choose-who-talks)
2. [Reference channels](#2-reference-channels)
3. [Write for the ear](#3-write-for-the-ear)
4. [The edit](#4-the-edit)
5. [Build it locally](#5-build-it-locally)
6. [Clips and rights](#6-clips-and-rights)
7. [Editor's review](#7-editors-review)

## 1. Choose Who Talks

The voice and the face carry the trust. Ask it with the format, at the top of the grouped questions,
because it decides everything else. When someone must talk, recommend the highest line that the user can do. If they asked for
an avatar, recommend their voice with a drawn avatar and mention the filmed option:

| Presenter                          | Result                               | Needs                                                                                                                  |
| :--------------------------------- | :----------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| **The user, filmed**               | Best. A phone and a close mic do     | One take, even with mistakes and pauses: they are cut                                                                  |
| **The user's voice, drawn avatar** | Personal, no camera                  | An audio recording; the presenter of the template                                                                      |
| **The user's voice, no face**      | Works when pictures change often     | An audio recording and twice as many visuals                                                                           |
| **Animal or object avatar**        | Light, memorable, easy to recognise  | The same voices; redraw the `#presenter` SVG of the template (keep the ids of head, eyes and mouth), or a native image |
| **Realistic talking avatar**       | Believable for seconds, then uncanny | An external service: cost, upload of a face and voice, explicit approval                                               |
| **Synthetic voice**                | Draft quality with system voices     | Fine to set the timing; say that it is a placeholder. A system or local engine is free                                 |

Never imitate the face or voice of a real person. Only exception: the user themself,
after their explicit yes. An agent without a talking-video tool says so instead of promising a
realistic avatar. Some platforms ask creators to declare realistic AI content: read
the platform's current help page before publishing
([YouTube](https://support.google.com/youtube/answer/14328491), read 2026-12-23,
targets realistic altered or generated content and exempts clearly unrealistic
animation and minor edits).

Ask it as a choice, never as an open question, and mark one as recommended:

```text
Presenter?  A. None, no voice: pictures, text and music
            B. A voice alone, over pictures
            C. You, filmed with a phone
            D. Drawn avatar, human or animal, with your voice or a synthetic one
            E. Realistic avatar: external service, cost and upload to approve first
            F. Other: describe it
```

**Which one to recommend:** C or D when the user wants to be a creator, give an opinion or build a
following; B for an explainer or a lesson too long to read on screen; A in every other case, above all for data, products and
feeds watched without sound. Skip the menu when the user already chose. An animal suits a light tone: on a
serious subject, say so and let the user decide.

**What follows:** C to E: this file (script, then one sheet). B:
[`explainer-video.md`](./explainer-video.md), also for an explainer without a voice. A:
[`story-and-boards.md`](./story-and-boards.md), with the pictures of [`professional-motion.md`](./professional-motion.md)
on a serious subject. Until the user answers, announce only the next step (an explainer: its turns).

**Format:** recommend vertical for "social networks" without more detail, horizontal for YouTube or a web
page, `4:5` when LinkedIn is the main target. Both means two compositions, not one crop.

**A channel rather than one video:** no precise topic given? Offer three, each with its first sentence. Keep
the avatar, colours and caption style in the project, so that the next episode reuses them.

## 2. Reference Channels

When the user names a channel, open two or three of its videos and note, with times:
who is on screen, the share of face and visuals, how often the picture changes, the
kind of visuals, the caption style, the first sentence. Report these **codes** and
build an own identity on them. Do not copy the set, logo, palette, character or
thumbnails. If the page cannot be read, say so and ask for a link or a screenshot.

## 3. Write for the Ear

- First sentence: the tension, no greeting. "You are told X. So why Y?"
- One idea per video, one step per sentence, 8 to 14 words. Talk to one person.
- Short sentences bring pauses: count 2.3 to 2.8 words per second, 65 to 85 words for
  30 s. Read the length of the draft (section 5) before showing the script.
- Alternate question and answer: each question is a cut point.
- Each sentence gets a visual intention in the script, before any drawing:

```text
SAYS                                        | SHOWS
"You are told AI codes 100 times faster."   | face, then split: 100×
"Coding is one third of your week."         | full visual: the list, one line per word
```

- End on the consequence for the viewer. A call to action is one short sentence.

## 4. The Edit

- **Three layouts, never twice the same in a row**: presenter full frame (hook,
  question, opinion), split (explain with the face), visual full frame (proof, demo,
  key figure). A demo and its result may follow each other. Vertical split: visual on top, face below.
- **Cut on words.** A picture arrives on the word that names it, not a beat later. Cut
  pauses down to about 0.2 s, and hide each jump with a layout change or a 1.15 to
  1.25× punch-in.
- **Rhythm**: a visible change every 1.5 to 3 s in a short, 3 to 6 s in a long video.
  Slow down on the one figure that matters, and leave it alone on screen.
- **Visuals prove, they do not decorate**: the real interface, a list that fills up, a
  calculation, a file, a map, a 3D object. No generic stock clip of people typing.
- **Captions**: 2 to 4 words, spoken word in the accent colour, always on the
  same height for a given layout, clear of the mouth and of the platform buttons.
- **Sound**: voice first at -14 LUFS, bed 18 dB or more under it and ducked, one
  discreet effect on cuts that matter. Not on all of them.
- A drawn presenter stays sober: adult proportions, few lines, small movements. Eyes
  need glasses or lids, or they look empty.

## 5. Build It Locally

[`templates/creator-explainer.html`](../templates/creator-explainer.html) holds the
three layouts, the captions, a drawn presenter whose mouth follows the voice, and
visuals revealed on spoken words. It fits vertical and horizontal frames.

Preview before any recording: put the script in `DRAFT`. Its word times are estimated,
so show it as a draft; the lint and the contact sheet already work. The template tells
the lint to check the end of every cue and refuses a `--duration` that is too short:

```bash
node "<skill-dir>/scripts/render_html_video.mjs" film.html --lint --contact-sheet sheet.png --preset shorts --duration 27
```

Animate a drawing with `DRAW`, from the words of the voice. If no source can be opened at
this stage, name the claims still to check: they block the render, not the preview.

1. Get the voice and its **word times**: transcribe the final recording with Whisper
   and word timestamps. Do not trust the word events of a speech engine without
   checking them against the audio; they can drift. Without Whisper, ask before
   installing it, or place the words between the pauses that `silencedetect` finds and
   check three of them by frame.
2. Prepare it. This cuts the pauses, moves the word times with them, and measures the
   loudness of each frame:

   ```bash
   node "<skill-dir>/scripts/voice_track.mjs" take.mp4 transcript.json voice --tighten 0.2
   ```

3. Copy the template next to `voice.js` and edit `CUES`. A cue starts on a spoken phrase
   (`say`), so the edit survives a new recording. `data-say` reveals a line of a visual
   on its word: keep one element without it, so that a visual never opens empty.
4. Filmed presenter: add `--frames take` to the command of step 2. The pictures replace the
   drawn presenter, and the same cuts apply to them. Split a take of more than 5 minutes.
5. Clips: `node "<skill-dir>/scripts/voice_track.mjs" clip.mp4 --frames clip` exports them,
   then use `show: { frames: "clip", fps: 30, count }` with the printed count. For
   serious 3D inserts, use [`professional-motion.md`](./professional-motion.md).
6. Lint and look at the contact sheet, render with `--fps 30` (a warning says when `voice.js` was not
   found), then mix voice and ducked music:

   ```bash
   ffmpeg -i silent.mp4 -i voice.wav -i bed.wav -filter_complex "[1]aformat=channel_layouts=stereo,asplit[v][k];[2][k]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=250,volume=0.5[m];[v][m]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5[a]" -map 0:v -map "[a]" -ar 48000 -c:v copy -c:a aac -b:a 192k final.mp4
   ```

## 6. Clips and Rights

Without footage or a generation tool, the "clips" are inserts animated here: say so, and
name the one shot that the user could film. Otherwise use, in this order: the user's own
footage and screen recordings, clips made for the video, then libraries whose licence
allows the use (note the link and licence of each clip in the plan). A clip taken from another creator, a film or a TV channel needs
permission or a legal exception that the user must judge: crediting the owner or
keeping it short does not make it allowed by itself. Offer to recreate the idea instead.

## 7. Editor's Review

Check on the finished file, with the sound measured and one frame per second on a sheet:

1. Does the first second show the subject, with the first word already spoken?
2. Muted, is it clear? Eyes closed, is it clear?
3. Does each visual arrive on its word? Check three of them on exact frames.
4. Is there a stretch longer than the rhythm of section 4 without a change?
5. Does any caption cover a mouth, a figure or a platform button?
6. Is every figure sourced, on screen or in the description?
7. Would a viewer think of a specific creator? If so, move further away.

Tell the user what a real take or voice would improve.
