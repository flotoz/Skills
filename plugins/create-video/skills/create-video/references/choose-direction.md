# Choose the Direction: Format, Structure, Style, Movement

Read this file when the user has not settled the format, the style or the animation, or
asks "which style", "what works", "make it look good". It ends on **one recommended
direction**, not a menu. Skip any question that the brief, the project or an approved
bible already answers.

## Contents

1. [The tree](#1-the-tree)
2. [Job: structure, length, route](#2-job-structure-length-route)
3. [Place: format](#3-place-format)
4. [Look](#4-look)
5. [Movement](#5-movement)
6. [From shot to shot](#6-from-shot-to-shot)
7. [Engine](#7-engine)
8. [The direction card](#8-the-direction-card)

## 1. The Tree

```text
What exists already?
├─ Footage to edit ........................ raw-footage-editing.md, leave this tree
├─ A page already animated ................ engines.md section 8, leave this tree
├─ A look to respect (brand, bible) ....... keep it, skip section 4
└─ Nothing, a text or captures
   └─ What must the viewer do after it?
      ├─ Want or try a product ............ LAUNCH    product-launch.md
      ├─ Understand something ............. EXPLAIN   explainer-video.md (a rule, a process too)
      ├─ Believe a figure or a result ..... PROVE     professional-motion.md
      ├─ Know how to do a task ............ SHOW      the task on a screen, or with hands
      ├─ Feel or remember a story ......... TELL      story-and-boards.md
      ├─ Come back to a person ............ PRESENT   creator-video.md
      └─ Notice a name or a message ....... SIGN      one shot, under 10 s
         └─ Where is it seen? ............. section 3
            └─ Do strangers meet it in a feed?
               ├─ Yes, and it is a series, a new account or a paid test
               │     → outlier-study.md BEFORE the look
               └─ No → no study
                  └─ Look (4) → movement (5) → engine (7) → card (8)
```

Two jobs in one brief ("explain and sell")? The first action wanted from the viewer
wins; the other gets the last shot. If the job is unknown, it is the first question to ask:
everything else depends on it.

SHOW has no guide of its own, because it needs no pitch and no board: get the real captures or a take, write one
sentence per step, mark the place with `templates/overlay-callouts.html`, check on one sheet.

## 2. Job: Structure, Length, Route

Lengths are starting points from practice, not platform rules.

| Job         | Structure                                      | Length          | Subject on screen               | Fails when                                |
| :---------- | :--------------------------------------------- | :-------------- | :------------------------------ | :---------------------------------------- |
| **LAUNCH**  | Change, reveal, proofs, result, name           | 15-45 s         | The real product                | It lists features, or hides the interface |
| **EXPLAIN** | Question, usual answer, but, mechanism, answer | 30-60 s, 5 min+ | The mechanism, evidence         | A definition opens the film               |
| **PROVE**   | Scale, event, consequence                      | 15-40 s         | The quantity itself             | Several figures compete                   |
| **SHOW**    | Result first, then the steps                   | 10-60 s         | The screen, one action per shot | The cursor wanders, text is too small     |
| **TELL**    | Want, obstacle, turn, ending                   | 20-90 s         | A character or an object        | Nothing is lost if it fails               |
| **PRESENT** | Tension, points, payoff                        | 30-90 s         | A face or a voice, with inserts | The pictures repeat the words             |
| **SIGN**    | One transformation, then hold                  | 3-10 s          | The name or the sentence        | More than one idea                        |

## 3. Place: Format

| Seen on                        | Format                     | Consequence                                                     |
| :----------------------------- | :------------------------- | :-------------------------------------------------------------- |
| TikTok, Reels, Shorts          | `9:16`                     | First frame readable and already in the action; captions        |
| LinkedIn, Instagram feed       | `4:5`, or `1:1`            | Understood without sound                                        |
| YouTube, site hero, conference | `16:9`                     | Sound may carry; on a site hero, silent and looped              |
| Article, documentation, PR     | `16:9`, silent WebM        | Last frame returns to the first                                 |
| Several of them                | One composition per format | Same shots and times, another layout. Never a crop of the first |

Place unknown: take `16:9` for a site or a sales meeting, `9:16` when the only plan is "the networks", mark it as assumed
and ask. Length unknown: the shortest of the row that holds the proofs, 15 s for one to three.

Exact sizes, safe zones and limits: [`destinations-and-specs.md`](./destinations-and-specs.md).

## 4. Look

Take the first line that is true. It gives a family; the exact style comes from the file named.

| If…                                        | Then                                                       | Source                                               |
| :----------------------------------------- | :--------------------------------------------------------- | :--------------------------------------------------- |
| The subject is software and captures exist | **Product film**: real interface, large, on a quiet ground | [`product-launch.md`](./product-launch.md)           |
| The proof is a quantity                    | **Data sculpture**, or flat charts if precision matters    | [`professional-motion.md`](./professional-motion.md) |
| The subject is a system, hardware, a flow  | **Technical blueprint**, isometric, or a thread            | same, and explainer `thread`                         |
| The message is a sentence, an opinion      | **Kinetic or editorial type**                              | same                                                 |
| It is about places, people, craft          | **Real footage**, or realistic native images; never SVG    | [`media-sources.md`](./media-sources.md)             |
| It is mathematics or an algorithm          | **3Blue1Brown**                                            | Manim                                                |
| Characters, humour, children, fiction      | **Illustrated**, chosen on 3 boards                        | [`styles-catalog.md`](./styles-catalog.md)           |
| None of these                              | **Editorial type** with one real object or picture         | [`professional-motion.md`](./professional-motion.md) |

Then check the choice against the audience. A look that is common in the field makes a
film easy to place and easy to forget: keep its codes for a serious or regulated subject,
break **one** of them (ground, scale, material, point of view) when attention is
the problem. A trend is a reason only for a video that lives a few weeks.

## 5. Movement

Ask what the movement **means**. A movement that has no line here is decoration: remove it.

| The picture must say      | Movement                                                 | Time              | Avoid                           |
| :------------------------ | :------------------------------------------------------- | :---------------- | :------------------------------ |
| Read this                 | Line rises from behind a mask, then stays still          | 0.5-0.8 s         | Letters one by one, blur        |
| Look here                 | Camera travels to it, then a frame or an arrow           | 0.6-1 s, then 0.3 | Zoom with nothing at the end    |
| This becomes that         | Same object changes shape, size or place (match move)    | 0.6-1.2 s         | Fade from one to the other      |
| This causes that          | A line runs from one to the other; the second reacts     | 0.4-0.8 s         | Both at the same time           |
| More, less, how many      | Lengths grow from zero together, number locked to them   | 0.8-1.5 s         | A counter alone                 |
| One after the other       | Entry in reading order, 60-120 ms apart                  | under 0.8 s all   | A long queue                    |
| It is made of these parts | Exploded view, layers move apart along one axis          | 1-2 s             | Parts leaving in all directions |
| The user acts             | Pointer arrives, presses (scale 0.96), interface answers | 0.8-1.2 s         | An answer before the press      |
| It is large, or far       | Camera pulls back without a cut                          | 1.5-3 s           | A bigger font                   |
| Time passes, it goes on   | Slow constant drift or a loop                            | whole shot        | Several drifts together         |
| Playful, light            | One overshoot, on one object                             | 0.4-0.6 s         | Bounce on text or on data       |

- **Curve**: enter with ease-out, leave with a shorter ease-in, travel on screen with ease-in-out.
  Linear only for a drift or a scroll. Springs only in a playful register.
- **One main movement at a time**. While text is read, nothing else starts.
- **Hold**: after it settles, leave its reading time (about 3 words per second) plus 0.5 to 1 s.
- **One family per film**: choose two or three lines above and repeat them. The same meaning
  always moves in the same way.
- Longer times for large objects and wide frames, shorter ones for small objects.
- No more than 3 flashes per second, ever; no shake or spin of the whole frame on a site.

## 6. From Shot to Shot

```text
Same object in both shots? ......... match move: it travels or grows into the next shot
Same place, another moment? ........ straight cut on the movement
New idea, same argument? ........... straight cut, change the scale of the framing
New chapter? ....................... one marked transition, always the same one
Two states to compare? ............. wipe that follows the comparison
None of these ...................... straight cut
```

If more than one cut in five has an effect, the effects are what one remembers.

## 7. Engine

```text
Native image or video tool, and the look is painted or photographic? → native-generation.md
Text, interface, data, 2D ....... HTML page (CSS, Web Animations, GSAP) → render_html_video.mjs
  Project already in React, or many variants from data .............. Remotion
  Project already on HyperFrames, or blocks from its registry wanted  HyperFrames
Quantities or an object with real light ........ style-studio-film.html, else Blender
Equations ...................................... Manim
Animation made in After Effects ................ Lottie export, moved by the page
```

Choose the engine last: it serves the look. If the available engine cannot give the
look, say it and change the look; do not imitate it badly. Setup, licences and
libraries: [`engines.md`](./engines.md).

## 8. The Direction Card

Give the card in the first answer, on assumptions, **in the same turn** as the questions that could
change it: at most four, among the place, what the viewer must do, what exists (captures,
brand), one video or a series. The rest are stated defaults. This limit wins over the longer lists of other files,
plus the presenter question when someone may speak. The promises, pitches or hooks come after the yes.

```text
Direction: <name in five words>
Job:       <verb> → <structure>
Format:    <ratio, length, sound>
Look:      <family>, <ground, accent, type>, if attention is the problem, the one code it breaks
Movement:  <two or three lines of section 5, on which object>
Engine:    <engine>, cost <0 or estimate>
Study:     <none | quick | full>, because <reason>
Instead:   <second direction>, better if <condition>
```

Once the card has its yes, the look is chosen: make **one** preview sheet, not 3 boards. Make the
3 boards of [`story-and-boards.md`](./story-and-boards.md) only for characters or fiction, or when the user
hesitates between looks. If the user delegates, take the first direction and record it as `assumed`.
