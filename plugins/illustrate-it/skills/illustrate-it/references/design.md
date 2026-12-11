# Design pass

Run it before the first render and again on the final PNGs. Contrast and accessibility are linted; craft is not, so this list is checked by eye.

## Pick the language

GitHub renders Mermaid in a Markdown fence and shows an `.svg` as an image; nothing else draws in a doc. Any other tool means a committed export, and its output must still follow both themes.

| Need                                                                     | Language                                                    | Why not the others                                                                                                     |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Flow, architecture, workflow, sequence, states, data model, timeline     | Mermaid                                                     | Native, diffs, follows the theme                                                                                       |
| A chart that needs direct labels, a highlight, a target or an annotation | JSON spec → `scripts/chart.mjs` → SVG                       | `xychart-beta` has no legend, no label, no annotation                                                                  |
| A mechanism, an anatomy, a layout to scale                               | Hand-written SVG                                            | Mermaid cannot place parts                                                                                             |
| An architecture for a slide, a website or a chat                         | JSON spec → `scripts/arch.mjs` (ELK) → SVG, WebP            | A doc keeps Mermaid, which diffs; hand coordinates drift and cross                                                     |
| A thing or a place in 3D                                                 | JSON spec → `scripts/scene.mjs` (three.js) → SVG, WebP      | A hand-drawn projection drifts; a WebGL page renders nowhere in a doc                                                  |
| —                                                                        | Never D2, PlantUML, Graphviz, Excalidraw, Vega-Lite exports | Fixed colours with no `prefers-color-scheme`: one theme always breaks, and the source drifts from the export           |
| —                                                                        | Never a PNG or a model-generated image in a doc             | No dark variant, no diff, text not selectable; other destinations take WebP exported from a source (`destinations.md`) |

## Hierarchy

The eye lands on the claim first, then the context, then the detail.

- **3 text levels at most**: title 14–16 px weight 600; label 13 px weight 400; secondary 12 px in the secondary ink. Never a fourth size, never italic or underline inside a drawing.
- **2 weights at most**: 400 and 600. Bold marks a name, never a sentence.
- **1 focus**: one element, and the edges of its path, carry the accent colour; only the element takes the thick stroke. Two focuses are zero focuses. The order ramp is its own axis, with no focus beside it.
- **Stroke ladder**: 1 px for frames and leaders, 1.5 px for components and edges, 2.5 px for the focus. Never a fourth width.
- Grey is the default; colour is spent, not sprinkled. A picture with every node coloured has no story.
- **3 neutral depths**: `context` (lighter tint, 1 px) recedes, `default` sits, `focus` leads. Nuance the background before adding a hue.

## Typography

- Sentence case everywhere (`Quote recorder`, not `Quote Recorder` or `QUOTE RECORDER`); code identifiers keep their case.
- Numbers in tabular figures (`font-variant-numeric: tabular-nums`), with a unit, in English notation: `320 ms`, `70%`, `1,221`.
- Align text to a shared edge: labels of a column left-aligned, numbers right-aligned on the decimal.
- One term per concept across the doc and the picture: if the prose says `tariff`, the node never says `rate table`.

## Space and grid

- 8 px grid: every position and size is a multiple of 8 (4 for fine adjustments).
- Padding inside a box ≥ 12 px; gap between siblings ≥ 24 px; gap between groups ≥ 48 px. Space groups more than it separates items (proximity reads as relation).
- Same-kind elements share size and spacing; one odd size reads as a meaning.
- Leave 16 px of canvas margin on every side; nothing touches the frame.

## Ink economy

- Remove before adding: no shadow, gradient, 3D, decorative icon or background pattern of yours (the `neo` look's soft node shadow comes from GitHub). Rectangles get 6 px rounded corners (`rx:6,ry:6`, in the palette classes): softer than square boxes, and they cost no ink.
- Label directly instead of using a legend: the name sits next to its line, the value at the end of its bar.
- Gridlines only when the values are not labelled, light and dashed; never a box around the plot.
- Arrows: one head style, filled, at the target end only; a two-way exchange is two arrows.

## Charts

- Bars start at zero; a line may zoom on its range, and its axis shows the range.
- Sort categories by value unless they have a natural order (time, stages).
- Grey the context, colour the point: the bars that make the claim take the accent, the rest stay neutral.
- A reference (target, SLO, previous value) is a dashed secondary line with its label at the end.
- An annotation names the event that explains the shape (`Cache shipped`), never repeats the value.
- Series differ by colour **and** dash pattern, and each is labelled at its end.

## Final look

Squint at the PNG (or blur it): the focus and the main path must still stand out, and nothing else should. Then read it at 50 % width, the phone case: every label must stay legible.
