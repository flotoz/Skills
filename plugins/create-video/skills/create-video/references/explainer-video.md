# Explainer: Viral Short or Ten-Minute YouTube Film

Read this file to explain a subject with a hook, a story, data, sources and rhythm: a
vertical short made to travel, or a horizontal film of 3 to 20 minutes. When a presenter is on
screen, read [`creator-video.md`](./creator-video.md) too. The goal is EXPLAIN: the questions and the card
come from [`choose-direction.md`](./choose-direction.md); the idea turn is the hooks, then the script.

**Never promise views.** Nobody controls distribution. Say it in one sentence, then work on what the
maker controls: the promise, the first seconds, clarity, rhythm, the ending, and learning
from the curve of the last video.

## Contents

1. [Turns with the user](#1-turns-with-the-user)
2. [Promise and hook](#2-promise-and-hook)
3. [Research before writing](#3-research-before-writing)
4. [Build the story](#4-build-the-story)
5. [Recipes by length](#5-recipes-by-length)
6. [Pictures that prove](#6-pictures-that-prove)
7. [Write and render with `film.json`](#7-write-and-render-with-filmjson)
8. [Sound](#8-sound)
9. [Publish and learn](#9-publish-and-learn)

## 1. Turns With the User

| Turn                   | Short                                                   | Long film                                                                 |
| :--------------------- | :------------------------------------------------------ | :------------------------------------------------------------------------ |
| **1. Direction**       | 3 hooks, one payoff, the source of the claim, who talks | Title, thumbnail idea, main question, 3 hooks, sources to read, who talks |
| **2. Idea: script**    | Every sentence with its picture                         | Outline in chapters first, then the script                                |
| **3. Preview**         | One contact sheet                                       | Contact sheet, then the first chapter finished, before the others         |
| **Then: film and kit** | Video, caption, credits                                 | Video, chapters, sources, subtitles, thumbnail                            |

The hooks come with the card, unless the goal, the length or the source is still open: then they follow the answers. For
the voice, recommend the user's own recording over the pictures, and a filmed face when they build a
following. No voice at all keeps this file: the script becomes the text on screen, in shorter scenes.
Announce the turns, so that a long film is no surprise. "You choose, I check the preview" goes straight to turn 3:
put the script, the sources and the defaults next to the sheet.

**The user's own figure may be wrong.** Open one main source before turn 1 when a tool allows it, the others before the script. A premise that is
false, or that has no source, is said first, with what the sources do say; it is often the best hook. A source that
only a third party quotes is marked "to confirm". Without access, list the claims to check and write no
figure from memory.

## 2. Promise and Hook

Write one sentence: what the viewer knows at the end and did not know before. The title, the first
sentence, the thumbnail and the ending all keep this same promise. A hook that the film does
not pay is a lie, and viewers leave at the moment they notice it.

Offer three hooks built on **different ideas**, never three wordings of one:

| Hook              | Form                                                        |
| :---------------- | :---------------------------------------------------------- |
| **Contradiction** | A thing that everyone believes, and the fact that breaks it |
| **Stake**         | What it costs the viewer today                              |
| **Object**        | One strange, concrete thing on screen, not explained yet    |
| **Result first**  | The ending shown at once, then "how did we get there?"      |
| **Question**      | One that the viewer cannot answer and wants to              |

Judge each, for yourself, on: understood without sound, true and sourced, makes one ask "why?",
kept by the payoff. Recommend one and say why in a sentence. The first frame carries the subject and readable
words: no greeting, logo, empty background or "in this video".

## 3. Research Before Writing

1. Read primary sources first: the law, the dataset, the study, the official page. An article that
   quotes them is a lead, not a source.
2. Keep a list: claim, exact figure and unit, year, place, source, link, day read.
3. Look for what contradicts the idea. The best objection belongs in the film.
4. Turn each figure into a size that one can feel (per day, per person, "one in four"), computed from the
   source, with the calculation kept in the list.
5. Separate what is known, what is likely and what is your example. The voice says which.

## 4. Build the Story

- **One spine.** One main question from the first to the last minute. A chapter that does not
  help to answer it goes, even when it is interesting.
- **"But" or "therefore" between chapters.** If only "and then" fits, move or cut the chapter.
- **Need before notion.** Show the situation that fails, then give the word for it. A definition that comes
  first has no reason to be remembered.
- **Open questions.** Open one at the start, one or two on the way, and close every one. Write them
  in `loops`: the check refuses one that is never closed.
- **Alternate**: a scene with a person, a place or an object, then the general rule, then the proof.
- **End** on the answer and what it changes for the viewer, then stop. One call to action at most.

## 5. Recipes by Length

Starting points from practice, not platform rules. Adapt them to the subject.

### Short, 20 to 60 s, about 2.5 words per second

| Time      | What happens                                                     |
| :-------- | :--------------------------------------------------------------- |
| 0-3 s     | Hook, the subject already on screen                              |
| 3-10 s    | Why the usual answer is wrong or incomplete                      |
| 10 s-80 % | The explanation in 2 or 3 steps, one picture per sentence        |
| Last 20 % | The payoff, then a last sentence that can lead back to the first |

### Film of about 10 min, 1,300 to 1,500 words, 5 to 7 chapters

| Part                | What happens                                                       |
| :------------------ | :----------------------------------------------------------------- |
| 0:00-0:30           | Hook, stake, main question. No summary of the film                 |
| 1. The situation    | One concrete case that shows the problem                           |
| 2. The usual answer | What people believe, shown fairly                                  |
| 3. But              | The figure or the document that breaks it                          |
| 4. Therefore        | The mechanism, step by step: the heart of the film                 |
| 5. But              | The best objection, or the limit of the explanation                |
| 6. The answer       | The main question answered in a few sentences, and what it changes |

In a short, something visible changes every 1.5 to 3 s; in a long film, every 3 to 6 s, with rests of
10 s on a strong picture. Change the **kind** of picture at each new idea. A long film that keeps the
rhythm of a short is tiring.

## 6. Pictures That Prove

Choose from what the sentence claims:

| The sentence says…               | Show                          | `type`              |
| :------------------------------- | :---------------------------- | :------------------ |
| One figure                       | The figure alone              | `number`            |
| More or less than                | Bars from zero                | `bars`              |
| It changed with time             | A curve with the event named  | `line`              |
| So many out of a hundred         | Dots to count                 | `share`             |
| It is written in…                | The page, passage highlighted | `document`          |
| First, then, at last             | A list that fills up          | `steps`, `timeline` |
| Here, between these places       | A map                         | `map`               |
| This rather than that            | Two sides                     | `compare`           |
| Look at this thing or this place | A photo or a clip             | `image`, `clip`     |
| This leads to that               | One map, followed by the eye  | `thread`            |

- Mix them with real pictures: an all-chart film looks like a slide deck. Footage and licences:
  [`media-sources.md`](./media-sources.md). Serious 3D: [`professional-motion.md`](./professional-motion.md).
  A mechanism that no type shows deserves its own drawing, rendered apart and placed as a `clip`.
- Every figure keeps its unit, and its source on screen. Quote a document word for word.
- One accent colour for the thing to look at; other colours only when they mean something.

### The explanation thread

Boxes on one large map: a line runs from each to the next, and the camera follows it without a cut.
Offer it when the subject is a **chain of reasoning** (a cause, a mechanism, an objection), a tool to present,
or when the user wants "a line from scene to scene". Not for a story with places and people, where real pictures
win. In a film of several chapters, each chapter starts a new map: use it for the mechanism, not for ten minutes.

```json
{
  "say": "Why? Because shipping is a chain. Coding gets faster. The rest does not.",
  "show": {
    "type": "thread",
    "sound": "pop.wav",
    "nodes": [
      { "title": "Shipping is a *chain*", "icon": "link" },
      [
        { "text": "Coding", "icon": "bolt", "tone": "good", "on": "coding" },
        { "text": "The rest", "icon": "clock", "tone": "bad", "on": "the rest" }
      ]
    ]
  }
}
```

- **A box** holds one of: `text` (a label), `title` (a card), `stamp` (a verdict), `value` with `unit` and
  `label` (it counts), `items` (`[{text, icon, tone, on}]`, a list that grows), `src` (a capture, with `frame`:
  `phone` or a `url` bar, `tap`: `[x, y]` in % to press a button; `credit` goes in `show`), or `show` (any other type
  of the table, `height` in % of the short side). `*stars*` set the accent.
- **The line**: two or three boxes in an inner list split it, and it closes on the next box; `"from": 2` continues
  from the second one only. `thread` scenes that follow each other stay one map: start a new one for each source.
- **No capture at hand**: ask for one, or draw it and say so in `credit` ("Fictional screen"). Never pass a drawn screen for a real one.
- **Colours**: `tone` `good` for a gain, `bad` for a problem, `accent`, `dark`. Never for decoration.
- **Rhythm**: a box every 1.5 to 2.5 s, 2 to 5 words, on the word that says it. Vary them: never four labels in a
  row, and a real capture, a figure or a chart every 4 to 6 boxes.
- **Icons**: `alert bolt box chart check clock code cross download eye file gear heart home idea laptop link lock money
people person search server star`, or a picture file (`"icon": "logo.svg"`).
- A video that the user likes gives the principle, never its logo, mascot, texts or exact look.

## 7. Write and Render With `film.json`

One file holds the script, the pictures and the sources, for both lengths. It replaces `video-plan.json`:

```json
{
  "title": "Why is the sky blue?",
  "lang": "en",
  "format": "youtube",
  "promise": "You will know why the sky is blue at noon and red at night.",
  "targetSec": 600,
  "voice": "voice.js",
  "music": "bed.wav",
  "sources": {
    "nasa": {
      "title": "Why Is the Sky Blue?",
      "short": "NASA Space Place",
      "url": "https://spaceplace.nasa.gov/blue-sky/",
      "checked": "2026-12-24"
    }
  },
  "loops": [{ "open": "why is it red", "close": "only the red is left" }],
  "chapters": [
    {
      "title": "White light, blue sky",
      "scenes": [
        {
          "say": "Sunlight is white. So why is the sky blue?",
          "show": { "type": "title", "title": "Why is the sky blue?" }
        }
      ]
    },
    {
      "title": "The shortest wave",
      "link": "therefore",
      "scenes": [
        {
          "say": "Red has a long wave. Blue has a short one.",
          "source": "nasa",
          "enter": "push",
          "show": {
            "type": "steps",
            "heading": "Two waves",
            "items": [
              { "text": "Red: long", "on": "long wave" },
              { "text": "Blue: short", "on": "short one" }
            ]
          }
        }
      ]
    }
  ]
}
```

```bash
node "<skill-dir>/scripts/explainer_film.mjs" check film.json
node "<skill-dir>/scripts/explainer_film.mjs" build film.json --chapter 1
node "<skill-dir>/scripts/explainer_film.mjs" render film.json film.mp4 --chapter 1
node "<skill-dir>/scripts/explainer_film.mjs" publish film.json
```

- `check` refuses a figure without a source, a picture without a credit, an empty first frame, a
  greeting and an open question left open. It warns about long still scenes and sentences.
- `build` writes the page and prints its size and duration: pass them to `render_html_video.mjs`
  with `--lint --contact-sheet`, without `--frames` (the page lists the moments to look at), and look at the sheet.
- `render` without `--chapter` makes the whole film. Finished chapters are kept in `film-build/`
  and only changed ones are rendered again. Time the first chapter, announce the rest, and run it in the background.
- `on`: the spoken words that make an element appear; copy them from `say`, elided word included ("d'un plan", not "un plan"). A figure said for an example takes
  `"example": true` instead of `source`.
- `enter`: `push`, `rise`, `fade` or `zoom` between two scenes; nothing means a straight cut. Keep
  effects for a change of chapter or idea. `"sound": "whoosh.wav"` on a scene plays it at the first frame; in a `thread`, `sound` in `show` plays at each box.
- Fields by type: `number` (`value`, `unit`, `label`), `bars` (`unit`, `items[{label, value, hot, color}]`),
  `line` (`unit`, `points[[x, y]]`, `marks[{x, label, below}]`), `share` (`count`, `of`, `label`),
  `steps` (`items[{text}]`), `timeline` (`items[{date, text}]`), `compare` (`sides[{label, value, hot, color}]`),
  `document` (`title`, `text`, `highlight`), `map` (`geo` GeoJSON file, `bbox`, `highlight[{name}]`,
  `places[{label, lon, lat}]`, `route{points}`), `image` (`src`, `focus`), `clip` (`frames`, `fps`, `count`: see
  [`creator-video.md`](./creator-video.md) section 5). All accept `heading`, `credit` and `on`.
- Own look: copy `templates/explainer-film.html` and name the copy in `template`, or set `theme` (`accent`,
  `bg`, `panel`, `ink`…, the CSS variables of the template). `"look": "paper"` in `theme` gives a light version.
- One subject, two videos: write a second script for the short. A long film cut at 45 s has no payoff.

## 8. Sound

- **Voice**: a person's recording is best, by far. Prepare it with `voice_track.mjs`
  ([`creator-video.md`](./creator-video.md), section 5) and put `voice.js` in `voice`: the pictures move
  to the spoken words. Until then the times are estimated and the file is a draft: say so.
- **No recording, or a voice that the user does not want to give**: a synthetic one, local and free. It writes the
  times of the words with the spelling of the script, so no transcription:

  ```bash
  uv run "<skill-dir>/scripts/speak.py" film.json take.wav words.json --language fr --pronounce "SaaS=sasse"
  node "<skill-dir>/scripts/voice_track.mjs" take.wav words.json voice
  ```

  Needs [`uv`](https://docs.astral.sh/uv/). Languages: `en en-gb fr es it pt-br hi`. The first run stops and asks for
  `--download` (354 MB, once): get the user's yes. French has a single voice, of middling quality; its `CREDIT` line goes in the description, with a word that the voice is synthetic.
  Make one chapter first (`--chapter 1`) and have the user listen: names, acronyms and figures are what it says wrong, and `--pronounce`
  corrects them without changing the captions (`CHECK` lists a name that it did not find). Never the voice of a real person.

- **Newer voices**: when a synthetic voice is chosen, open once the
  [list of Kokoro voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) and look for one in the language
  of the film that the skill does not hold (French on 2027-01-02: `ff_siwis` alone; `--voice list` prints what the model holds, once it is there). Found: name it, with its grade and licence, and
  let the user choose; `--voice` takes it if the model of the skill holds it, otherwise say that the skill must be updated
  first, and never download another model on your own. Nothing new, or no network: go on with the default, without a word.
- **Music**: `render` lowers it under the voice and masters to -14 LUFS. A licensed track is best
  ([`media-sources.md`](./media-sources.md)). For a draft, or a sober bed, the skill makes simple free ones:

  ```bash
  node "<skill-dir>/scripts/make_sound.mjs" music bed.wav --mood calm --duration 60
  node "<skill-dir>/scripts/make_sound.mjs" whoosh whoosh.wav
  ```

  Moods: `calm`, `drive`, `tension`. Effects: `whoosh`, `pop`, `click`, `hit`, `riser`, `ding`, `type`, `glitch`.

- Change or stop the music when the idea turns: silence before a key figure is the cheapest effect there is.
- You cannot hear the result: measure it, say so, and ask the user to listen.

## 9. Publish and Learn

`publish` writes the chapters, sources and credits for the description, and an `.srt`. For YouTube, add three titles and
their thumbnails, and compare with the earlier episodes: [`youtube-channel.md`](./youtube-channel.md). For YouTube, chapters start at
00:00, with at least three of 10 s or more ([YouTube Help](https://support.google.com/youtube/answer/9884579), read
2026-12-24). Publishing itself is the user's act.

After publication, ask for the retention export (YouTube Studio, the video, Analytics, download):

```bash
node "<skill-dir>/scripts/read_retention.mjs" retention.csv film.json
```

A curve to read is an analysis: skip the pipeline, the plan and the brief questions. Check that the script is the
one of the published video. The command prints who is left after 30 s, the loss of a usual minute, the largest unusual
drop and the words said there. Report first the drop, or the opening when it is far below the user's other
videos, then **one** change for the next video. Read the script around it: an idea said before, a digression,
an answer given too early, a long still picture. The curve shows where people
leave, never why: present the cause as a guess, and compare with the user's own videos of the same length (ask for two or three), not with a universal figure. Without the script, `--duration` replaces `film.json`.
