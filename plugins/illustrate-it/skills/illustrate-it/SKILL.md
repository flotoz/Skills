---
name: illustrate-it
description: >-
  Illustrate anything for a doc, a PR, a website or a slide: architecture,
  workflow, sequence, states, chart (radar, donut, gauge, sunburst, nine-box,
  Stacey, EventStorming), Sankey, heatmap, mechanism, anatomy, 3D scene of an
  object or a place, bug recording. Mermaid, SVG, WebP or WebM picked by
  destination, accessible, linted and rendered. Use when the user asks to draw,
  illustrate, diagram, chart, or visualize how something works (schéma,
  graphique, Sankey, heatmap, radar, camembert, jauge, 3D, visuel). Not for
  logos, icons or full videos (use create-video).
version: "1.2.2"
author: Florian METOZ
license: MIT
effort: medium
disable-model-invocation: false
user-invocable: true
---

# Illustrate it

Draw what a cold reader would otherwise rebuild from prose: where data flows, who talks to whom, what an option changes, which states a thing goes through, what the numbers say, how a mechanism works inside, what a thing is made of. If a sentence says it faster, write the sentence.

Medium: a `mermaid` fence in the `.md`, which GitHub renders natively and which diffs. A chart that makes a claim is a JSON spec rendered to SVG by `scripts/chart.mjs`. An architecture shown on a slide, a website or a chat, not explained in a doc, is a JSON spec laid out by ELK and rendered by `scripts/arch.mjs` (`references/patterns/architecture.md`). Hand-written SVG only for a picture Mermaid cannot draw: a mechanism, an anatomy, a layout to scale (`references/svg.md`). Never D2, PlantUML, Graphviz, Excalidraw, Vega-Lite or model-generated images: GitHub does not render them, their exports ignore the dark theme, and they drift from their source (`references/design.md`).

Answer in the user's language; keep code identifiers as they are.

`<skill-dir>` in every command, here and in `references/`, is the folder holding this file (`${CLAUDE_SKILL_DIR}` in Claude Code). Run the commands from the user's project.

## Hard rules

- **Read-only.** Never edit code or docs to make a picture fit. Write the illustration to a file only when the user asks, and never run `gh pr create` or post to a PR without explicit user confirmation. `create-pr` is manual-only: if it is installed, tell the user they can type `/create-pr`, never start it yourself.
- **Install nothing without asking.** Only run `mise trust`, `mise install`, or Playwright browser installs after the user confirms.
- **Step aside for artwork.** Logos, icons, and illustrations of art/brand are out of scope; full videos go to `create-video`.

## 0. Know where it goes

Infer the destination and the format from the request and the file at hand. A doc, a PR, an ADR, a spec or any `.md` is a GitHub doc: Mermaid or SVG, straight to section 1, no question. Only a request that names another destination (a website, a slide, Slack, an email) or asks to **show** a thing rather than explain a claim (a 3D shop, an object, a visual) reads `references/destinations.md`, which picks the lightest lossless format: SVG, else WebP for a still, WebM for a video. When the format is in doubt there, ask the user, with SVG then WebP as the recommendation.

## 1. Find the claim

- Write the takeaway in one sentence (`a cache miss is the only path that reaches Cosmos DB`). It becomes the `accDescr` and the caption. If you cannot write it, ask the user. A **show** image writes what it shows instead (`a shoe shop: counter, shelves, fitting bench`).
- Draw from the code, Terraform or config, never from memory. Never invent a node, edge or protocol. An element you inferred, including any config that lives outside the repo (App Configuration, Key Vault), gets a `?` in its label and a mention in the caption, unless the user confirms it.
- Ask before drawing when the answer changes the picture: the reader or the question is unclear, two readings of the request lead to different diagrams, or the doc and the code disagree (draw the code, or fix it first?). One question per decision, your recommendation first; never pick silently. Invoked by another skill, with no user to answer: follow your recommendation and state the choice in the caption or the report.

## 2. Pick the type by the question

| The reader asks                                                                                                                     | Diagram                                                                                                                                                 | Template in `references/patterns/`                  |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| What talks to what, what lives where?                                                                                               | `flowchart LR` + `subgraph` per boundary (C4 container)                                                                                                 | `flowchart.md`                                      |
| The same, on a slide, a website or a chat                                                                                           | Architecture showcase: roles, icons, zones, hot path (`arch.mjs` → SVG, WebP)                                                                           | `architecture.md`                                   |
| How does data move through stages?                                                                                                  | `flowchart LR`, one `subgraph` per deployable; amounts that add up are a Sankey (`chart.md`)                                                            | `flowchart.md`                                      |
| What does this option change?                                                                                                       | Before/after on one skeleton                                                                                                                            | `flowchart.md`                                      |
| What does this PR add, change or remove? (a PR, a changelog, a migration note)                                                      | Change diagram: colour and shape per kind, border per change, one view picked by the reviewer's question                                                | `change.md`                                         |
| What are the steps, what decides, who does each?                                                                                    | `flowchart LR` for decisions, `TD` for a workflow, the role on each step's second line                                                                  | `flowchart.md`                                      |
| Which checks must pass before it acts?                                                                                              | Gate chain: the checks in one `subgraph`, one exit for any failure                                                                                      | `flowchart.md`                                      |
| Who calls whom, in what order?                                                                                                      | `sequenceDiagram` + `autonumber`                                                                                                                        | `sequence.md`                                       |
| A messaging pattern: saga, outbox, publish/subscribe? Who publishes and who consumes each event?                                    | `sequenceDiagram` for a saga or an outbox, `flowchart LR` for a fan-out or an event map, a P/C table past 6 events                                      | `messaging.md`                                      |
| Which states does it go through? / How is the data shaped?                                                                          | `stateDiagram-v2` / `erDiagram`                                                                                                                         | `state-and-data.md`                                 |
| How does a business process run, who acts, where does it hurt (EventStorming)?                                                      | `chart.mjs` `eventstorming` spec: sticky notes, actors, hotspots, legend                                                                                | `chart.md`, specs in `charts/`                      |
| How do these ideas relate? (a concept map, a knowledge graph)                                                                       | `flowchart LR`, the central concept in `focus`, a verb on every edge (`stores`, `example of`); never a force-directed web or a click-to-expand explorer | `flowchart.md` (concept map)                        |
| A named notation: UML class or use case, Merise MCD or MCT, Event Modeling, an EventStorming board edited by hand, DDD context map? | `classDiagram`, `erDiagram` with `(min,max)`, `flowchart`; a Core Domain Chart is a `quadrantChart`                                                     | `modelling.md`                                      |
| What happened when? Which option wins?                                                                                              | `timeline`, `gantt` / `quadrantChart`, a 3 × 3 table for a nine-box in a doc (the `chart.mjs` `ninebox` spec on a slide)                                | `time-and-tradeoffs.md`                             |
| What do the numbers say? Where does the volume go? What adds up to the total?                                                       | A table, then one chart: a `chart.mjs` spec (bars, lines, Sankey) or a quick `xychart-beta`; which one, and the refused forms, in `chart.md`            | `chart.md`, specs in `charts/`                      |
| How do two sets relate, cell by cell? (a correlation matrix)                                                                        | Heatmap: the value in every cell, the tint for the pattern (`chart.mjs` `heatmap` spec)                                                                 | `chart.md`, `charts/rating-factor-correlation.json` |
| What is it made of, what does each part do?                                                                                         | Anatomy: the object once, numbered callouts (SVG)                                                                                                       | `mechanism.md`                                      |
| How does it work inside, stage by stage?                                                                                            | Small multiples: one panel per stage, only the moving part changes (SVG)                                                                                | `mechanism.md`                                      |
| What does this thing or place look like?                                                                                            | 3D scene: a few solids, numbered callouts (`scene.mjs` → SVG, WebP)                                                                                     | `scene.md`                                          |
| How does it behave on screen? (a bug, a journey, a demo)                                                                            | Screen recording at a human pace (`record.mjs` → WebM), for a PR, an issue or a chat                                                                    | `recording.md`                                      |
| Must the reader see the change happen? (a website, a slide, a PR, a chat; a measure over time is a chart)                           | Animation played once, eased, in CSS; WebM through `record.mjs`                                                                                         | `motion.md`, `motions/`                             |

Read only the template file you need. For `gitGraph`, use the Mermaid syntax unstyled.

- **Several rows fit the question** equally: a decision to settle as section 1 says, a scheduled run counting as having no user.
- **No row fits** a requested form (a mindmap, a pie): draw the row that answers the reader's question, and name the refused form in the caption or the report (for `radar` and `sunburst`, use `chart.mjs` specs in `chart.md`). The linter refuses Mermaid types no row routes to.

## 3. Budget the complexity

- 5–12 nodes, 15 at most; 3–9 callouts on an anatomy, 3–6 panels on a cycle. Above that, draw an overview plus one detail diagram per area. Keep one abstraction level per diagram.
- At most 4 words per label line and 2 lines per label: `BillingAPI<br/>.NET 10`. GitHub paints labels wider than it sized their box, so a longer line spills out or is cut. Edge labels can also wrap.
- Fit a ~900 px column: at most ~6 nodes per row. Wider than that, wrap into a second row, split the diagram, or move the detail to the caption. Never break a `subgraph` boundary to save width.
- Fit one screen: a flowchart or state diagram taller than 900 px stays at most 1.5 times as tall as it is wide (`render.sh` fails it). A tall `TD` ladder becomes `LR`, a gate chain, or two diagrams.
- A diamond holds a question of at most 3 words: it grows with the square of its label. Three or more checks that end in the same exit are a gate chain, a numbered `subgraph` with one `all pass` and one `any fails` edge, never a ladder of diamonds whose `no` edges all cross to one node (`flowchart.md`).
- Every meaningful edge gets a verb, plus a protocol when it matters (`POST /quotes · HTTPS`). Never write `uses`.
- One reading direction, one-way arrows. A loop is one labelled back-edge, never a ring.
- An edge bends twice at most: `render.sh` fails one that bends more (`scripts/edge-bends.mjs`). Reorder the declarations, move a node across a `subgraph`, flip `LR`/`TD`, or start with the `NETWORK_SIMPLEX` frontmatter of `change.md`.
- One `focus` element is the point of the picture, and everything else stays neutral. Leave it out when the claim is the whole flow. The outcomes still read apart: `✓` on the success end, `risk` and `✗` on the failure end.

## 4. Readable on black and on white

GitHub shows the same block on `#ffffff` or `#0d1117`, depending on the reader's theme, and swaps the Mermaid theme itself. Every illustration holds on both: text ≥ 4.5:1 against what it sits on, tints included, and every line, arrow or chart mark ≥ 3:1. Background:

- **Mermaid** draws on the page: transparent, never a panel. A chart sets `xyChart.backgroundColor: "transparent"`.
- **SVG** paints its own `.canvas`, `#ffffff` or `#0d1117` with the theme, so it stays readable in a viewer whose theme and page disagree (IDE preview, Slack, PDF).

Never pin a colour against the theme swap:

| Do                                                                         | Never                                                                            |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Translucent 8-digit fills, alpha ≤ `40`: `fill:#0072B233`                  | Opaque fills: `#ECECFF` glows on black, `#1f2328` vanishes on it                 |
| Strokes ≥ 3:1 on both backgrounds: the `references/palette.md` block       | `#E69F00` / `#56B4E9` strokes (2.3:1 on white), near-black or near-white strokes |
| Labels in the theme's text colour                                          | A forced `color:`                                                                |
| `box rgba(…) Label`, `rect rgba(…)`                                        | `box Azure Team`: `Azure` is a CSS colour and becomes the fill                   |
| Let GitHub pick the theme; a chart only sets the frontmatter of `chart.md` | `%%{init}%%`, `theme:`, any other `themeVariables`, `look:`                      |

`scripts/check-illustration.mjs` enforces these rules and section 5's: colours and contrast, theme overrides, diagram types outside the section 2 picker, `accTitle`/`accDescr`, image alt text, no legacy raster or video (PNG, JPEG, GIF, BMP, TIFF, ICO, HEIC, AVIF, MP4, MOV, AVI…) embedded in a doc, the flowchart label and diamond budgets, edges that converge on one exit, `<small>`, and the SVG canvas, ink and font size. `render.sh` and `preview-svg.mjs` run it first.

Never let colour carry meaning alone: pair it with a shape (`cyl` store, `das` queue, `stadium` actor, `hex` third party), a line style (`-.->` async) or a badge (`＋` new, `✎` changed, `❌` removed, `✗` fails). Never let red versus green be the only contrast. Colour answers one question per picture: emphasis by default, else status, order (one hue whose tint deepens) or, for an inventory only, kind (`references/palette.md`). A change diagram is the exception: colour and shape tell the kind, the border and the badge tell the change (`change.md`).

## 5. Accessible to every reader

- The diagram starts with `accTitle:` (≤ 8 words) and `accDescr:` (the claim, conclusion first, 1–3 sentences, never a list of boxes). An SVG carries the same in `<title>` and `<desc>`, an `<img>` in its `alt`.
- A sentence before the fence introduces it. After the fence, an italic caption gives the takeaway and the legend of every repeated encoding: `*Dashed arrows are asynchronous; the highlighted node is the one this ADR changes.*` With two encodings or more, a closed `<details><summary><sub>Legend</sub></summary>` fold follows the caption: one chip of `references/patterns/legend/` per encoding the drawing uses, none it does not, each an image tag 20 px high (`<img src="…/legend/focus.svg" alt="the point of the picture" height="20">`), by its path in a repository doc and by its absolute URL in a PR body (`patterns/change.md`); the caption then keeps the takeaway only. Any abbreviation on the drawing (ACL, OHS/PL, P/C) still gets a key table: one row per abbreviation it uses.
- A chart, a diagram of more than 10 nodes, or one that backs a decision (an ADR, an option choice), gets a list or table with the same facts under it.
- Text is never smaller than 12 px in an SVG, and nothing moves in a doc: no animation. Motion is for a website, a slide, a PR or a chat, played once (`motion.md`).
- Write labels in the user's language (keeping code identifiers as they are); expand acronyms unless common in the team.

## 6. Render, look, fix

```bash
bash "<skill-dir>/scripts/render.sh" path/to/doc.md [out-dir]   # or a .mmd; writes <name>-<n>-light.png and -dark.png
```

Read both PNGs of every diagram, the dark one first. Fix in this order:

1. lint and parse errors;
2. truth against the code;
3. shape: too tall for one screen, an edge bending more than twice, a ladder of diamonds, or a fan of same-label edges (section 3);
4. crossing edges (reorder declarations, move a node across a `subgraph`, flip `LR`/`TD`);
5. clipped or overlapping labels;
6. anything invisible or glowing on either background;
7. noise that does not serve the claim;
8. craft, by the design pass of `references/design.md`: hierarchy, type, grid, ink economy, then the squint test.

The PNGs fit every label to its box exactly; GitHub does not (section 3), so a label that fits only just here may spill out on the PR: keep the label budget, which the lint enforces, and look at the diagram on the PR before merging.

A PR description or comment is Markdown too: write the body to a draft file and run `render.sh` on it until green. Ask for explicit confirmation before posting (`gh pr create --body-file`). The PR page is where most readers meet the diagram.

An SVG skips step 1: preview it with `scripts/preview-svg.mjs` (`references/svg.md`) and fix in the same order. A `chart.mjs` SVG is fixed in its spec, then regenerated, never edited by hand. It usually takes 2–4 rounds. Then show the user the final light and dark PNGs. When no user is present (a subagent), report their paths instead.

## 7. Keep it maintainable

- Descriptive ids (`billingApi`, not `A`), never a keyword: `graph`, `end`, `subgraph`, `style`, `class` break the parser (use `msGraph`). Quote labels that hold punctuation: `-->|"reads (hit)"|`.
- `<br/>` is safe; `<small>`, `<b>`, `<i>` and `fa:` icons are not: GitHub sizes a `<small>` line small but paints it full size.
- `render.sh` uses the settings GitHub renders with: ELK layout and the `neo` look, whose soft node shadow is GitHub's, not yours. Its Mermaid is the one `mise.lock` locks under mermaid-cli, possibly newer than GitHub's. GitHub ignores icon packs. Use `flowchart` or `arch.mjs` instead of unsupported beta types (`architecture-beta`, `block-beta`), which `check-illustration.mjs` rejects.
- A diagram ships in the doc change it serves (`docs(<scope>): …`).
- When returning a standalone illustration in chat, close with concise `Sources`, `Unverified` (or `none`), `Checks`, and `Zoom` lines.

Sources: Mermaid accessibility, WCAG 2.2 (SC 1.1.1, 1.4.1, 1.4.3, 1.4.11), the Okabe & Ito palette, Anthropic diagramming guidance, the Excalidraw render-view-fix loop, C4, Tufte's small multiples, technical illustration practice (callouts, cutaways, exploded views).
