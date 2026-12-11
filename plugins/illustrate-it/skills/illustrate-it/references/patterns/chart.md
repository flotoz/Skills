# Chart templates

For a reader who asks what the numbers say. The table comes first: it is the text alternative, it keeps the exact values greppable, and it is often enough on its own. Add one chart only when the shape (a drop, a gap, a trend) is the claim. Copy the closest template, then replace its content with the real figures. `render.sh` on this file must stay green.

## Pick the tool

- **Crafted chart, the default in a doc that makes a claim**: write a JSON spec, run `node .agents/skills/illustrate-it/scripts/chart.mjs <name>.json --table`, commit the spec and the SVG next to the doc, embed the SVG and paste the printed table under it. The generator draws what `xychart-beta` cannot: the context in grey and the bars that make the claim in the accent, values and series names labelled directly, a dashed reference line, event annotations, series told apart by colour and dash, both themes on its own canvas. It refuses a spec without a `description` (the claim), with several bar series or more than 3 lines.
- **Sankey diagram**: a `sankey` spec, for a reader who asks where the volume goes or what adds up to a total (section below).
- **Quick `xychart-beta`**: a chart an agent appends to in place (a tracker curve), or a throwaway. Templates below.

Spec templates in `charts/`, each with its rendered SVG: `latency-target.json` (bars against a target, an annotation), `quotes-by-channel.json` (share by category), `error-rate-trend.json` (three series, a reference, an annotation), `quote-billing-flow.json` (requests through the billing engines, with their losses), `premium-breakdown.json` (a premium built from its components).

| Field                  | Meaning                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------------------- |
| `type`                 | `bar` (≤ 12 categories), `barh` (long labels, share), `line` (trend, ≤ 3 series), `sankey` (flow, below) |
| `title`, `subtitle`    | The measure; the unit and scope (`Milliseconds · target 200 ms`)                                         |
| `description`          | The claim, conclusion first: the SVG `<desc>`                                                            |
| `unit`                 | Appended to every value: `ms`, `%`                                                                       |
| `categories`, `series` | The x values; `[{ "name", "values" }]`, one value per category                                           |
| `focus`                | Categories in the accent; the rest go grey. Omit to colour all bars                                      |
| `reference`            | `{ "value", "label" }`: a target, an SLO, the previous value                                             |
| `annotations`          | `[{ "at": <category>, "label" }]`: the event that explains the shape                                     |
| `yMin`, `height`       | Line zoom floor (default 0); canvas height (default 320)                                                 |

## Pick the chart

| The reader asks                                                              | Chart                                                                                        | Never                                                                                             |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Which category is bigger? What share does each take?                         | `barh` spec, or `xychart-beta horizontal`, bars sorted by value                              | `pie`: on the dark theme its first slice is near-black on black, and slices differ by colour only |
| How did one measure move over time?                                          | `bar` spec (≤ 12 points), `line` spec (more), or `xychart-beta`                              | Two series of the same kind in `xychart-beta`: it has no legend                                   |
| Is the measure above or under a target?                                      | `bar` spec with `reference` and `focus`, or one `bar` plus one flat `line` in `xychart-beta` | A third series                                                                                    |
| How do up to 3 series compare over time?                                     | `line` spec: each labelled at its end, with its own dash                                     | `xychart-beta`: colour alone would tell them apart                                                |
| Where does the volume go, what adds up to the total, how much at each split? | `sankey` spec: a Sankey diagram, the width is the amount                                     | `sankey-beta`: its links vanish on the dark theme                                                 |
| How much flows from one stage to the next, in a quick sketch?                | A flowchart with the count on each edge (`-->\|"95 %"\|`), or a table                        |                                                                                                   |
| How do options compare on two criteria?                                      | `quadrantChart` (`time-and-tradeoffs.md`)                                                    |                                                                                                   |
| More than 3 series                                                           | Small multiples: one chart per series, same axis range                                       | One chart where colour alone tells them apart                                                     |

## Rules

- The chart `title` names the measure and its unit (`p95 latency (ms)`); the caption states the claim (`Latency dropped by 65% once the cache shipped.`). Craft rules for charts: `../design.md`.
- Bars start at zero. A line may zoom on its range, and the axis labels show it.
- Every `xychart-beta` carries the frontmatter below. `backgroundColor: "transparent"` lets the page show through: without it, the dark theme paints a grey `#333` panel. `plotColorPalette` replaces the default bars, `#ECECFF`, which are 1.1:1 on white. These two keys are the only theme overrides the linter accepts.
- Series colours, in this order: `#0072B2` (the measure), `#D55E00` (the target or the comparison). The caption names each one by shape and colour: `*Bars are the monthly p95; the orange line is the 200 ms target.*`
- `accTitle` and `accDescr` work in `xychart-beta`, not in `sankey-beta`: a Sankey diagram is a `sankey` spec.
- `showDataLabel` puts values on bars, but its text is not checked against the bar colour: keep the values in the table.

## Measure against a target

```mermaid
---
config:
  themeVariables:
    xyChart:
      backgroundColor: "transparent"
      plotColorPalette: "#0072B2, #D55E00"
---
xychart-beta
  accTitle: Quote latency against target
  accDescr: The p95 latency stayed above the 200 ms target until the cache shipped in September, then fell to about half of it.
  title "p95 quote latency (ms)"
  x-axis [Jun, Jul, Aug, Sep, Oct]
  y-axis "ms" 0 --> 400
  bar [320, 310, 300, 120, 110]
  line [200, 200, 200, 200, 200]
```

_Bars are the monthly p95; the orange line is the 200 ms target._

| Month | p95 (ms) |
| ----- | -------- |
| Jun   | 320      |
| Jul   | 310      |
| Aug   | 300      |
| Sep   | 120      |
| Oct   | 110      |

## Share by category

Sort the bars by value, largest first. Horizontal bars keep long labels readable.

```mermaid
---
config:
  themeVariables:
    xyChart:
      backgroundColor: "transparent"
      plotColorPalette: "#0072B2"
---
xychart-beta horizontal
  accTitle: Quotes by channel
  accDescr: The API carries 70 % of quotes, the portal 20 % and batch imports 10 %.
  title "Share of quotes by channel (%)"
  x-axis [API, Portal, Batch]
  y-axis "% of quotes" 0 --> 100
  bar [70, 20, 10]
```

## Sankey diagram

A Sankey diagram: the sources on the left, every split on the way, the outcomes on the right. The width of every band is its amount, so the biggest flow reads first, and the eye follows one request or one euro from where it comes from to where it goes. It fits any conserved quantity: partner requests that become quotes or fail, engine by engine; a premium built from its pure premium, loadings, commission and taxes; a budget split by team.

![Partner quote requests by billing engine: 9,000 of 10,000 become a quote, 500 rejected by APIM, 500 engine errors](charts/quote-billing-flow.svg)

_Blue bands end in a quote, vermillion bands in a loss, also tagged ✗; volumes are illustrative._

![Premium breakdown: a 64 € pure premium, 15 € of loadings and a 30 € commission make a 109 € premium excluding tax, plus 11 € of taxes for 120 € including tax](charts/premium-breakdown.svg)

_Flows also merge: the components on the left add up to the premium on the right; the blue band is the pure premium, amounts are illustrative._

| Field   | Meaning                                                                                        |
| ------- | ---------------------------------------------------------------------------------------------- |
| `links` | `[{ "source", "target", "value" }]`, in drawing order, top to bottom: the nodes come from them |
| `focus` | Nodes whose bands take the accent (the savings, the converted share)                           |
| `risk`  | Nodes whose bands take vermillion (a loss, a rejection): tag their label `✗` too               |
| `share` | `true` adds each node's share of the total source amount to its label                          |

- Every node in the middle balances: what comes in goes out. The generator refuses a node that leaks: draw the remainder as its own link (`Left over`, `✗ Lost`), it is often the claim.
- A flow reads one way: a loop is refused, draw it as a flowchart.
- 15 nodes and 5 stages at most: group the small flows into `Other`, and give the detail in the table.
- A loss leaves at the stage it happens, under the flow that goes on: declare the main link first.
- `--table` prints one row per link (`From | To | Amount | Share of total`): paste it under the image.

### Animated, for a website or a slide

`--animate` also writes `<name>-animated.svg`: the flows fill once from left to right, each stage's labels fading in as the flow reaches them, done in under 3 s. A reader who asks for reduced motion gets the still picture. Use it only where the reader chose to look (a landing page, a slide); a doc, a PR or an issue embeds the still SVG, and the lint refuses the animated one there (WCAG 2.2.2: an `<img>` cannot be paused). In a deck, start the slide on it so the reader sees it play.

```bash
node .agents/skills/illustrate-it/scripts/chart.mjs <name>.json --table --animate
```

## Volume through stages

The quick Mermaid version of a Sankey diagram, readable on both themes: the count rides on the edge, and the lost share leaves on a `risk` branch.

```mermaid
flowchart LR
  accTitle: Quote request funnel
  accDescr: Of 100 partner requests, 95 reach BillingAPI and 90 become quotes. APIM rejects 5 and billing fails on 5.

  partner@{ shape: stadium, label: "Partner<br/>100" }
  apim["APIM"]
  billingApi["BillingAPI"]
  quote@{ shape: stadium, label: "Quote<br/>90" }
  rejected@{ shape: stadium, label: "✗ Rejected<br/>5" }
  failed@{ shape: stadium, label: "✗ Error<br/>5" }

  partner -->|100| apim
  apim -->|95| billingApi
  apim -.->|5| rejected
  billingApi -->|90| quote
  billingApi -.->|5| failed

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px
  classDef risk fill:#D55E0026,stroke:#D55E00,stroke-width:2.5px
  class quote focus
  class rejected,failed risk
  linkStyle default stroke-width:1.5px
```

_Dashed branches are losses; the counts are per 100 partner requests._

## Beyond Mermaid

A chart Mermaid cannot draw (several lines labelled at their end, a distribution, an annotated threshold) is a hand-written SVG (`../svg.md`): label each line at its end instead of a legend, gridlines in the neutral stroke, dashed, 1 px, and the values in a table under the image.
