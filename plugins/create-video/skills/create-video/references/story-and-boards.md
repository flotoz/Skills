# Story & Boards: Let the User Direct

Read this file when the video tells a story or shows characters, and for any
creative brief without a chosen look. Skip it for cuts, subtitles, UI demos and
data clips.

**Register first.** Story does not mean cartoon. For a business, technical or data
subject, stay professional unless the user asked for characters or humour: the
pitches follow an object and an event, and the boards show the directions of
[`professional-motion.md`](./professional-motion.md). Everything below about
heroes, opponents and character drawing is for the illustrated register.

The user directs, you propose. Their choices are the inputs of the video, and
each one is easier to make on something concrete than on a list of style names.

## Contents

1. [The three decisions](#1-the-three-decisions)
2. [Story pitches](#2-story-pitches)
3. [Boards](#3-boards)
4. [Record the choices](#4-record-the-choices)
5. [When to ask less](#5-when-to-ask-less)

## 1. The Three Decisions

One turn each, in this order: a board drawn before the story is chosen is wasted.

| Turn          | You show                               | The user decides                                                                              |
| :------------ | :------------------------------------- | :-------------------------------------------------------------------------------------------- |
| **1. Brief**  | One grouped set of questions           | Vertical or horizontal, presenter or not, duration, audience, idea to remember, audio, budget |
| **2. Story**  | 3 pitches in text                      | One story, or a mix ("2 with the ending of 1")                                                |
| **3. Boards** | 3 boards of that story, in one picture | What is filmed or characters, and image style, mixable ("characters of A, image of C")        |

- At most six questions: format, presenter, duration, audience and idea, sound, then what the source
  leaves open. State the rest as defaults (1080p, 30 fps, look, zero cost) that the user can change.
- "My article" without a link: look for it in the project, else ask for it with the questions.
- Stop after each turn and wait. Use the host's question tool when it has one,
  with your recommendation first.
- Say how many decisions are left, so the user can answer "you choose" at any point.
- Never ask again for what the prompt, the project or an earlier answer settles.
- Change the story after the boards? Redo only the frames that it touches.

## 2. Story Pitches

Read the source (article, script, notes) first and write down **one idea** the
viewer must remember, with the facts that prove it. Every pitch carries that same
idea. Invent characters and situations freely, never a figure or a quote.

Pitches differ by **what happens**, not by tone. Take three different engines:

| Story engine        | What happens                                             | Suits                              |
| :------------------ | :------------------------------------------------------- | :--------------------------------- |
| **Duel**            | The problem is an opponent; it wins until its weak point | A bottleneck, a bug, a bad habit   |
| **Chained team**    | One strong hero is held back by others, then frees them  | Systems, dependencies, teamwork    |
| **Heist / mission** | A plan, a crew, one thing goes wrong, a clever way out   | Launches, processes, migrations    |
| **Investigation**   | A clue does not fit; the culprit is not the obvious one  | Counter-intuitive findings, causes |
| **Two paths**       | Same start, two choices, two endings side by side        | Comparisons, before and after      |
| **Escalation**      | A small shortcut works, then costs more each time        | Risk, debt, security               |
| **Mock trailer**    | Grand trailer codes over a tiny everyday problem         | Humour, product teasers            |

Write each pitch in this form, short enough to compare at a glance:

```text
A. <Title> (<story engine>, <tone>)
   Hero wants … but … until …
   0–3 s hook: … | 3–10 s: … | 10–20 s turn: … | 20–30 s ending: …
   Last line on screen: "…"
```

- Beats add up to the chosen duration. Count 3 beats up to 15 s, 4 to 5 for 30 s, 5 to 6
  for 45 s, 6 to 7 for 60 s. More beats than that become unreadable.
- The hook shows the conflict at once. The **turn** is caused by the hero, and it
  is the idea of the source: if removing the idea leaves the plot intact, rewrite.
- One hero, one opponent, at most 4 supporting roles, each with a visible job.
- A process or a wait can be the opponent: give it a body. Never blame a person that
  the source does not blame.
- Recommend one pitch and say why in a sentence.
- Only if the user chose the viral structure, map the story on the hook, problem, solution, CTA
  roles of [`viral-structure-and-quality.md`](./viral-structure-and-quality.md).

## 3. Boards

Make **3 boards**, A, B and C, each with the **same three moments** of the chosen
story (hook, turn, ending) plus the hero and the opponent standing. Same moments,
so that the user compares looks and nothing else.

Vary two things, and name both under each board:

- **Characters**: how they are drawn. Heroic proportions, small big-headed
  figures, flat geometric shapes, objects brought to life (a padlock, a server),
  animals, paper puppets, ink silhouettes, minimal stick figures.
- **Image style**: from the catalog in [`styles-catalog.md`](./styles-catalog.md),
  limited to what the engine can deliver.

A colour filter over the same drawing is **one** option, not two: at least the
character design and the setting change from one board to the next. No characters
in the story? Vary the image style and the composition.

How to make them:

- **Built-in image tool**: one image per board, so 3 images. Say so before
  generating. The chosen board then becomes the reference sheet of
  [`native-generation.md`](./native-generation.md); no second approval is needed
  if it already shows every main character clearly.
- **Local engine**: one scene file per board with its own character drawing, then
  `--contact-sheet`. Its frames are evenly spaced, first and last included: with
  `--frames 4 --duration 3`, draw one moment at each of 0, 1, 2 and 3 s.
  Rough is fine, unreadable is not.
- Look at each board yourself first: the lint does not see text over a face. Fix
  that, cropped heads, and a character that resembles a known one.

Send the three in one picture or one message, labelled A, B, C, with one line on
what each suits. If the user mixes parts, make **one** combined board and get a
yes on it before producing.

## 4. Record the Choices

Once the boards are answered, write them in `video-plan.json`, so that a later turn or another agent keeps them:

```json
"decisions": {
  "duration": { "value": "30 s", "by": "user" },
  "story": { "value": "Duel: the hero against the Lock", "by": "user" },
  "characters": { "value": "Heroic proportions, one colour per role", "by": "user" },
  "imageStyle": { "value": "Comic cel-shaded, night city", "by": "user" },
  "audio": { "value": "Music and effects, no voice", "by": "brief" }
}
```

`by` is `user` (they chose), `brief` (already in the request) or `assumed` (you
chose). `check_video_plan.mjs` lists the assumed ones. Before a full render with
an assumed choice, ask, unless section 5 applies. Write "none" as the value of
`characters` when the video has none.

## 5. When to Ask Less

- **"You choose" / "just do it"**: decide story, characters and style yourself, make
  one board for your own check, record them as `assumed`, and list them in the final
  answer with an offer to change one. Paid calls and uploads still need a yes.
- **No user present**: same, within the limits of SKILL.md section 0.
- **The brief already tells the story** (conflict and ending; a subject with an activity is only a premise): skip the pitches and show
  the timed beats with the brief questions or the boards, whichever comes first.
- **A mixed story** needs no turn of its own: restate its beats above the boards.
- **The look is given** (a style, a brand, an approved bible): skip the boards and
  make one preview sheet, or none with a bible.
- **Two decisions left at most, all small**: put them in one turn.
