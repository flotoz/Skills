# Palette

The palette uses Okabe & Ito hues, which stay distinct under the common forms of colour blindness.

- **Fills** are translucent (8-digit hex, the last two digits are the alpha), so the node tints whatever background it sits on and the label keeps the theme's text colour.
- **Strokes** carry the meaning. Each one is ≥ 3:1 on both `#ffffff` and `#0d1117` (WCAG 1.4.11).
- **Text** is ≥ 4.5:1 on its background (WCAG 1.4.3), tint included: Mermaid takes it from the theme, an SVG from the ink tokens below.

## One colour axis per picture

Colour answers one question per picture. Pick the axis from the claim; everything off the axis stays grey, and the component kind is told by its shape (`cyl` store, `das` queue, `stadium` actor, `hex` third party), never by its colour, except in a change diagram, where the hue tells the kind and the border the change (`patterns/change.md`).

| Axis                  | The claim is about                                                                     | Classes                                                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Emphasis, the default | one service, one path                                                                  | `context`, `default`, `focus`, plus `risk` for a failure path                                                                                                                     |
| Status                | what passes, warns, fails, is new or removed                                           | `good`, `added`, `warning`, `risk`                                                                                                                                                |
| Order                 | a level, a maturity, a stage, a severity                                               | `step1` to `step4`                                                                                                                                                                |
| Kind                  | an inventory, where the kind is the point                                              | `store`, `async`, `external`                                                                                                                                                      |
| Kind and change       | what a PR adds, changes or removes (`patterns/change.md`)                              | kinds `actor`, `host`, `code` purple `#8957E5`, `domain` teal `#0E8A8A`, `data`, `config`, each with its shape; changes `added`, `changed`, `removed`, `same` set only the border |
| Role                  | an architecture showcase for a slide, a website or a chat (`patterns/architecture.md`) | `arch.mjs` roles: `compute` blue, `data` green, `messaging` amber, `external` pink dashed, `gateway` grey; the focus by its stroke and pill                                       |

| Class           | Meaning                          | Stroke (contrast on white / dark)   | Pair with                                         |
| --------------- | -------------------------------- | ----------------------------------- | ------------------------------------------------- |
| `context`       | Around the point, read last      | `#8B949E` (3.1 / 6.2), 1 px         | lighter tint                                      |
| `default`       | Neutral component                | `#8B949E` (3.1 / 6.2)               | its shape                                         |
| `focus`         | The point of the picture         | `#0072B2` (5.2 / 3.7)               | thick stroke, its path in blue                    |
| `good`          | Passes, healthy                  | `#009E73` (3.4 / 5.5)               | `✓` tag                                           |
| `added`         | New in this change               | `#009E73` (3.4 / 5.5)               | thick solid stroke + `＋` badge                   |
| `warning`       | Degraded, waiting, at risk       | `#B07D00` (3.6 / 5.2)               | `⚠` tag                                           |
| `risk`          | Fails, rejected, incident        | `#D55E00` (3.9 / 4.9)               | thick stroke + `✗` or `removed` tag               |
| `removed`       | Gone in this change              | `#8B949E` (3.1 / 6.2), dotted       | `❌` badge; an edge into it ends in a cross `--x` |
| `step1`–`step4` | Ordered levels, low to high      | `#0072B2` (5.2 / 3.7), tint deepens | `L1`…`L4` in the label                            |
| `store`         | Database, cache (kind axis)      | `#009E73` (3.4 / 5.5)               | `cyl`                                             |
| `async`         | Queue, topic, bus (kind axis)    | `#B07D00` (3.6 / 5.2)               | `das`, `-.->`                                     |
| `external`      | Partner, third party (kind axis) | `#CC79A7` (3.1 / 6.2)               | dashed stroke, `stadium` / `hex`                  |

The order ramp keeps one hue and deepens only the tint and the stroke, so it reads as more or less, never as different kinds; at most 4 steps, each named in its label. A status pairs green and vermillion with `✓` and `✗`, never with colour alone.

Paste the classes you use at the end of a `flowchart` or `stateDiagram-v2`. `stateDiagram-v2` rejects `classDef default`. `rx:6,ry:6` rounds the rectangles, the modern default; the other shapes ignore it, and a browser that ignores it draws square corners.

```text
  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef context fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  classDef good fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef added fill:#009E731A,stroke:#009E73,stroke-width:2.5px,rx:6,ry:6
  classDef warning fill:#B07D0026,stroke:#B07D00,stroke-width:1.5px,rx:6,ry:6
  classDef risk fill:#D55E0026,stroke:#D55E00,stroke-width:2.5px,rx:6,ry:6
  classDef removed fill:none,stroke:#8B949E,stroke-width:1.5px,stroke-dasharray:2 3,rx:6,ry:6
  classDef step1 fill:#0072B20D,stroke:#0072B2,stroke-width:1px,rx:6,ry:6
  classDef step2 fill:#0072B21F,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef step3 fill:#0072B230,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef step4 fill:#0072B240,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  classDef store fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef async fill:#B07D0026,stroke:#B07D00,stroke-width:1.5px,rx:6,ry:6
  classDef external fill:#CC79A726,stroke:#CC79A7,stroke-width:1.5px,stroke-dasharray:5 3,rx:6,ry:6
  linkStyle default stroke-width:1.5px
```

Other styles:

- **Boundary** `subgraph`: `style <id> fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4`.
- **Focus path**: the edges of the path the claim follows take the focus colour, `linkStyle <n>,<m> stroke:#0072B2,stroke-width:2.5px`; the other edges stay neutral. **Removed edge**: `linkStyle <n> stroke:#D55E00,stroke-width:2px,stroke-dasharray:3 3`. `<n>` counts edges from 0, in declaration order.
- **Failure or retry path**: a `-.->` edge labelled `✗ on failure`; the retry queue it parks in is a `das`.
- **Outcomes**: the success end is a neutral `stadium` tagged `✓`, the failure end a `risk` `stadium` tagged `✗`, so the two read apart without colour.
- **Sequences**: tint the focus step with `rect rgba(0, 114, 178, 0.12)` and a failure with `rect rgba(213, 94, 0, 0.12)`.
- **`erDiagram`, `timeline`, `gantt`, `quadrantChart`, `gitGraph`**: leave unstyled. Their themes already follow GitHub.
- **`xychart-beta`**: only the frontmatter of `patterns/chart.md` (transparent background, `#0072B2` then `#D55E00`). **`pie`, `sankey-beta`**: never, they fail on the dark theme; a Sankey diagram is a `chart.mjs` `sankey` spec.

## SVG tokens

An SVG paints its own `.canvas`, equal to the GitHub page, so it reads in any viewer (IDE preview, Slack, PDF) and the ratios above still hold.

| Token                                                          | Light                           | Dark                            | Contrast light / dark |
| -------------------------------------------------------------- | ------------------------------- | ------------------------------- | --------------------- |
| `.canvas` fill                                                 | `#ffffff`                       | `#0d1117`                       | —                     |
| `.canvas` border, decorative                                   | `#d1d9e0`                       | `#3d444d`                       | —                     |
| Ink, all text on a tint                                        | `#1f2328`                       | `#e6edf3`                       | 15.8 / 16.0           |
| Secondary text, on the canvas only                             | `#59636e`                       | `#9198a1`                       | 6.1 / 6.5             |
| Lines, arrows, pins                                            | `#59636e`                       | `#9198a1`                       | 6.1 / 6.5             |
| Seyès paper, decorative: squares, rulings, margin (`arch.mjs`) | `#b4b9e6`, `#e1e3f5`, `#eab0c0` | `#343a66`, `#1d2140`, `#5c2f3d` | —                     |

Never put the canvas on a subtle grey (`#f6f8fa`): the neutral stroke drops to 2.9:1 on it.
