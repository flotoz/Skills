# Mechanism templates

For a reader who asks how a thing works inside or what it is made of. Mermaid cannot place parts on a picture, so these are hand-written SVG: embedding, colours and checks are in `../svg.md`. Copy the closest template, then replace its content with what the code or the source document says.

## Pick the view

| The reader asks                             | View                                                                | Template                                |
| ------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------- |
| What is it made of, what does each part do? | Anatomy: the object once, numbered callouts                         | `anatomy.svg`                           |
| How does it work, stage by stage?           | Small multiples: one panel per stage on the same skeleton           | `cycle.svg`                             |
| What is hidden inside?                      | Cutaway: the shell open on one side, the inner layers to scale      | `anatomy.svg`, layers for bands         |
| How do the parts fit together?              | Exploded view: parts pulled apart along one axis, in assembly order | `anatomy.svg`, bands spaced on one axis |

A mechanism that is only a set of states and triggers (a circuit breaker, a policy lifecycle) is a `stateDiagram-v2` first. Draw small multiples when the reader must see what moves: a queue filling, a token bucket draining, a piston, a cache warming.

## Anatomy

- Draw the object flat and simplified: outlines, one translucent fill, no shading, no perspective, one level of detail.
- 3–9 numbered callouts. The number sits on the part; the label sits outside the object, in one aligned column or clockwise around it.
- Leader lines are thin and straight, or bent once on a diagonal. They never cross each other, nor a part they do not point to.
- A label is the part's name and its role, at most 4 words each.
- Under the image, a `# | Part | Role` table repeats the callouts: it is the text alternative and keeps the facts greppable.

## Small multiples

- 3–6 panels on one row: 4 panels of 180 px fill a 720 px `viewBox`. Same skeleton, same scale, same positions, so the eye compares only what differs.
- In each panel, highlight only what changes in that stage (focus stroke or tint); everything else stays neutral.
- The panel title is the step number and a verb (`1 · Intake`); one line of at most 4 words under the panel names the state.
- One arrow per moving part shows its direction; never draw a decorative arrow.
- The caption says where the cycle loops back (`after 4, back to 1`).

## Metaphors

Use a metaphor (engine, pipeline, funnel, gears) only when every visible part maps to a real one, and name the mapping in the caption: `The cylinder is the rating context; the spark is the tariff lookup.` A gear that maps to nothing is noise: drop it.
