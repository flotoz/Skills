# Story & Boards: Let the User Direct

Read this file when the goal is TELL, for the 3 pitches of PROVE, and whenever 3 boards are needed. The questions, the
card and the turns are in [`choose-direction.md`](./choose-direction.md), the styles in [`styles-catalog.md`](./styles-catalog.md).

**Story does not mean cartoon.** In the professional register, the pitches follow an object and an event
([`professional-motion.md`](./professional-motion.md), section 3). Heroes, opponents and character drawing below are for
the illustrated register.

The user directs, you propose: each choice is easier to make on something concrete than on a list of style names.

## Contents

1. [The three decisions](#1-the-three-decisions)
2. [Story pitches](#2-story-pitches)
3. [Boards](#3-boards)
4. [Record the choices](#4-record-the-choices)
5. [When to ask less](#5-when-to-ask-less)

## 1. The Three Decisions

For TELL, in this order: a board drawn before the story is chosen is wasted. The other goals and the turns that can be joined are
in [`choose-direction.md`](./choose-direction.md), section 5.

| Turn             | You show                               | The user decides                                                                 |
| :--------------- | :------------------------------------- | :------------------------------------------------------------------------------- |
| **1. Direction** | The questions and the card             | Goal, place, presenter, length                                                   |
| **2. Idea**      | 3 pitches in text                      | One story, or a mix ("2 with the ending of 1")                                   |
| **3. Preview**   | 3 boards of that story, in one picture | Characters or what is filmed, and style, mixable ("characters of A, image of C") |

- "My article" without a link: look for it in the project, else ask for it with the questions.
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
so that the user compares styles and nothing else.

Vary two things, and name both under each board:

- **Characters**: how they are drawn. Heroic proportions, small big-headed
  figures, flat geometric shapes, objects brought to life (a padlock, a server),
  animals, paper puppets, ink silhouettes, minimal stick figures.
- **Style**: three of [`styles-catalog.md`](./styles-catalog.md) that suit the tone and that the
  engine can deliver.

A colour filter over the same drawing is **one** option, not two: at least the
character design and the setting change from one board to the next. No characters
in the story? Vary the style and the composition.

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

Write them in `video-plan.json` as they come, and complete it once the preview is answered, so that a later turn or another agent keeps them:

```json
"decisions": {
  "duration": { "value": "30 s", "by": "user" },
  "story": { "value": "Duel: the hero against the Lock", "by": "user" },
  "characters": { "value": "Heroic proportions, one colour per role", "by": "user" },
  "style": { "value": "Comic cel, night city", "by": "user" },
  "audio": { "value": "Music and effects, no voice", "by": "brief" }
}
```

These five keys are required: `story` is the idea chosen, whatever the goal, and `style` a name of the catalogue. `goal`, `place`, `presenter`
and `movement` may be added in the same form.
`by` is `user` (they chose), `brief` (already in the request) or `assumed` (you
chose). `check_video_plan.mjs` lists the assumed ones. Before a full render with
an assumed choice, ask, unless section 5 applies. Write "none" as the value of
`characters` when the video has none.

## 5. When to Ask Less

- **"You choose" / "just do it"**: decide story, characters and style yourself, make
  one board for your own check, record them as `assumed`, and list them in the final
  answer with an offer to change one. Paid calls and uploads still need a yes.
- **No user present**: same, within the limits of SKILL.md section 0.
- **One scene, a teaser or a trailer whose action is given** ("a hero lands in a stormy city"): no pitches, show the timed beats with the
  boards or the sheet. **A tale or a cartoon with only a premise** ("a robot tidies its room"): pitches.
- **The brief already tells the story** (conflict and ending): no pitches; show the timed beats with the questions or the boards, whichever comes first.
- **A mixed story** needs no turn of its own: restate its beats above the boards.
- **The style is given** (a style, a brand, an approved bible): skip the boards and
  make one preview sheet, or none with a bible.
- **Only small decisions left** (place, presenter): ask them with the beats or the pitches, in one message.
