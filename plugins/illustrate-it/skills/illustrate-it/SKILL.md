---
name: illustrate-it
description: >-
  Draws one verified, accessible illustration from the real code, docs or
  data: workflow, mechanism, anatomy, layout, architecture, data flow,
  lifecycle, chart, 3D scene or screen recording, in Mermaid, SVG or WebM
  readable on light and dark themes. Use when the user asks to show, draw,
  map, diagram, chart, animate, record or visualize how something works or
  what it is made of (schéma, diagramme, dessine-moi, graphique), even if
  they do not say "diagram". Not for logos, icons or artwork.
version: "0.2.0"
author: Florian METOZ
license: MIT
effort: medium
disable-model-invocation: false
user-invocable: true
---

# Illustrate It

One question in, one illustration out. Every box, part or point maps to
something real: a file, a symbol, a step, a command, a measured value. An
illustration that invents a box or a number lies, and a reader cannot tell.

Answer in the user's language; keep code identifiers as they are.

## Hard rules

- **Read-only.** Never edit code or docs to make a picture fit. Write the
  illustration to a file only when the user asks.
- **No invented value.** A chart value without a named source (file, query,
  run, the user's message) is not drawn; a node without a source is removed
  or marked `?` under _Unverified_.
- **Step aside for artwork.** Logos, icons, mascots, banners and other
  decorative pictures are outside this skill. Do not refuse on its behalf:
  say in one line that it does not apply, drop its rules (sources, palette,
  lint) and help as you would without it.
- **Install nothing without asking.** `check-illustration.mjs` and `chart.mjs`
  need Node.js only. Optional generators (`arch.mjs`, `scene.mjs`,
  `record.mjs`, `preview-svg.mjs`) need `npm ci` inside `<skill-dir>/scripts/`
  (`elkjs`, `three`, `playwright`); if absent, ask before installing or fall
  back to Mermaid / zero-dependency SVG and say so. If Node.js is missing,
  check by hand and say the lint was not run.

## Inputs

`/illustrate-it <subject>`: a workflow, feature, engine, folder, use case,
spec, pull request or data set. No subject: illustrate the change in progress
(`git diff --stat` against the default branch).

**Ask before drawing** when a doubt would change the picture — one question
at a time, offering 2–4 readings with your pick first (unclear subject, kind,
reader, data source/period/unit, or destination). No doubt, no question.
Called by another skill or with no user to answer: ask nothing, take your
recommended reading and say so in the caption.

## Process

Copy this checklist and tick it (`<skill-dir>` is the folder containing this
`SKILL.md`, e.g. `${CLAUDE_SKILL_DIR}`):

```text
- [ ] 1. Locate the sources
- [ ] 2. Pick destination, kind and format
- [ ] 3. Budget complexity and design
- [ ] 4. Draft (Mermaid, SVG or script)
- [ ] 5. Verify: truth, lint, render, squint
- [ ] 6. Output and caption
```

### 1. Locate the sources

Read only what the subject forces: entry point, callers and callees up to two
levels; for a doc/spec, read it and linked files; for a chart, read the query,
file or run producing each value. Stop at framework wiring unless asked.

### 2. Pick destination, kind and format

Pick the format by destination first ([destinations.md](references/destinations.md)):
inline Mermaid for chat/PRs/GitHub docs; SVG (or `chart.mjs` / `arch.mjs` /
`scene.mjs`) when Mermaid cannot lay it out or for slides; WebM (`record.mjs`)
for screen journeys.

| The question is…                               | Kind / tool                     | Pattern                                                                                      |
| ---------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------- |
| What happens, in which order, who decides      | `flowchart LR/TD`               | [flowchart.md](references/patterns/flowchart.md)                                             |
| What drives it, what turns, what comes out     | Mechanism / anatomy / cycle     | [mechanism.md](references/patterns/mechanism.md)                                             |
| Who talks to whom, with which message          | `sequenceDiagram`               | [sequence.md](references/patterns/sequence.md)                                               |
| Which states or stored data link together      | `stateDiagram-v2` / `erDiagram` | [state-and-data.md](references/patterns/state-and-data.md)                                   |
| What is made of what in code                   | `classDiagram`                  | [modelling.md](references/patterns/modelling.md)                                             |
| Timeline, roadmap or 2×2 trade-off             | Timeline / quadrant             | [time-and-tradeoffs.md](references/patterns/time-and-tradeoffs.md)                           |
| System topology / multi-layer architecture     | `arch.mjs` (`elkjs`) or SVG     | [architecture.md](references/patterns/architecture.md)                                       |
| How a number evolves, compares or flows        | `xychart-beta` or `chart.mjs`   | [chart.md](references/patterns/chart.md)                                                     |
| What a physical object or 3D layout looks like | `scene.mjs` (`three`)           | [scene.md](references/patterns/scene.md)                                                     |
| How UI behaves or changes over time            | `record.mjs` / CSS motion       | [recording.md](references/patterns/recording.md), [motion.md](references/patterns/motion.md) |

Read only the pattern file you need. "How does it run" on a loop (worker,
scheduler, engine, sync) is a mechanism, not a branch-by-branch workflow.

### 3. Budget complexity and design

Read [design.md](references/design.md) and [palette.md](references/palette.md):

- **Size**: 5–12 nodes (15 max); 3–9 anatomy callouts; 3–6 cycle panels.
- **Labels**: ≤ 4 words per line, ≤ 2 lines (`<br/>`), using the code's own
  words. Diamonds hold ≤ 3 words; 3+ checks sharing an exit become a numbered
  gate-chain `subgraph` with one `all pass` and one `any fails` edge.
- **Contrast on light & dark**: text ≥ 4.5:1, strokes/marks ≥ 3:1; translucent
  fills (`alpha <= 40`), never opaque `#ECECFF` or forced `color:`; never let
  colour carry meaning alone (pair with shape, line style or text tag).
- **One focus**: highlight at most one `focus` node or edge; keep the rest
  neutral. Comparing options: side-by-side `subgraph`s connected to the system.
- If one sentence or a 3-row table says it faster, write that instead.

### 4. Draft

Include `accTitle:` (≤ 8 words) and `accDescr:` (claim, conclusion first, 1–3
sentences) in Mermaid, or `<title>`/`<desc>` in SVG ([svg.md](references/svg.md)).
For charts with `chart.mjs` (zero dependencies), run:
`node <skill-dir>/scripts/chart.mjs <spec.json> <out.svg>`.

### 5. Verify

1. **Truth**: map every node to `path:line`, doc section or command, and every
   chart value to its named source.
2. **Lint**: save the draft to a temp `.md` or `.svg` file and run
   `node <skill-dir>/scripts/check-illustration.mjs <file>` until it exits 0
   (enforces contrast, theme overrides, `accTitle`/`accDescr`, label/diamond
   budgets, converging edges, alt text, SVG canvas/ink/font size, and forbids
   legacy raster formats like PNG/JPEG/GIF). No Node.js: check by hand against
   [palette.md](references/palette.md) and state that lint was not run.
3. **Render & squint**: render on light and dark backgrounds when a renderer
   (`preview-svg.mjs`, `render.sh`, `mmdc`, IDE preview) is already available;
   otherwise say it was not rendered. Confirm the main path reads in one glance
   and in grayscale.

### 6. Output

````markdown
**<Subject>** — <the takeaway, in one sentence>

```mermaid
<diagram>
```

- Sources: <path:line or doc section per cluster, query per data series>
- Unverified: <nodes marked ?, or none>
- Checks: <check-illustration.mjs result, rendered or not>
- Zoom: <clusters worth a detailed illustration, or none>
````

Never claim a check that was not run. When writing into a doc, place the
illustration right under the heading after the prose takeaway, with an italic
caption stating the takeaway and legend.
