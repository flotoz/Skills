# Chart templates

For a reader who asks what the numbers say. The table comes first: it is the text alternative, it keeps the exact values greppable, and it is often enough on its own. Add one chart only when the shape (a drop, a gap, a trend) is the claim. Copy the closest template, then replace its content with the real figures. `render.sh` on this file must stay green.

## Pick the tool

- **Crafted chart, the default in a doc that makes a claim**: write a JSON spec, run `node .agents/skills/illustrate-it/scripts/chart.mjs <name>.json --table`, commit the spec and the SVG next to the doc, embed the SVG and paste the printed table under it. The generator draws what `xychart-beta` cannot: the context in grey and the bars that make the claim in the accent, values and series names labelled directly, a dashed reference line, event annotations, series told apart by colour and dash, both themes on its own canvas. It refuses a spec without a `description` (the claim), with several bar series or more than 3 lines.
- **Outside a doc**: a slide, a website or a chat that cannot show an SVG adds `--webp`, which also writes `<name>-light.webp` and `<name>-dark.webp` at 2x (`destinations.md`). Never by default: a doc embeds the SVG.
- **Sankey diagram**: a `sankey` spec, for a reader who asks where the volume goes or what adds up to a total (section below).
- **Quick `xychart-beta`**: a chart an agent appends to in place (a tracker curve), or a throwaway. Templates below.

Spec templates in `charts/`, each with its rendered SVG: `latency-target.json` (bars against a target, an annotation), `quotes-by-channel.json` (share by category), `error-rate-trend.json` (three series, a reference, an annotation), `quote-billing-flow.json` (requests through the billing engines, with their losses), `premium-breakdown.json` (a premium built from its components), `quotes-by-partner.json` (a share by partner then by product, where a sunburst was asked), `model-latency.json` (options on one criterion, where a radar was asked), `gauge-satisfaction.json` (a measure against its target, where a gauge was asked), `rating-factor-correlation.json` (a correlation matrix), `model-radar.json`, `market-donut.json`, `satisfaction-gauge.json` (a radar, a donut and a dial, where the reader expects them), `partner-sunburst.json`, `product-ninebox.json`, `project-stacey.json` (a two-level share, a GE-McKinsey nine-box and a Stacey matrix), `premium-waterfall.json`, `quote-funnel.json`, `sla-bullet.json`, `share-slope.json`, `api-kpi.json` (a bridge, a funnel, targets per row, a before/after shift and KPI tiles), `partner-scatter.json`, `latency-box.json`, `deploy-calendar.json`, `premium-treemap.json` (a bubble chart, box plots, a calendar heatmap and a treemap), `quote-eventstorming.json` (a process EventStorming).

| Field                  | Meaning                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                 | `bar` (≤ 12 categories), `barh` (long labels, share), `line` (trend, ≤ 3 series), `sankey` (flow, below), `heatmap` (matrix, below), `radar`, `donut`, `gauge`, `sunburst`, `ninebox`, `stacey` (forms the reader expects, below), `waterfall`, `funnel`, `bullet`, `slope`, `kpi`, `scatter`, `box`, `calendar`, `treemap`, `eventstorming` (below) |
| `title`, `subtitle`    | The measure; the unit and scope (`Milliseconds · target 200 ms`)                                                                                                                                                                                                                                                                                     |
| `description`          | The claim, conclusion first: the SVG `<desc>`                                                                                                                                                                                                                                                                                                        |
| `unit`                 | Appended to every value: `ms`, `%`                                                                                                                                                                                                                                                                                                                   |
| `categories`, `series` | The x values; `[{ "name", "values" }]`, one value per category                                                                                                                                                                                                                                                                                       |
| `focus`                | Categories in the accent; the rest go grey. Omit to colour all bars                                                                                                                                                                                                                                                                                  |
| `reference`            | `{ "value", "label" }`: a target, an SLO, the previous value                                                                                                                                                                                                                                                                                         |
| `annotations`          | `[{ "at": <category>, "label" }]`: the event that explains the shape                                                                                                                                                                                                                                                                                 |
| `yMin`, `height`       | Line zoom floor (default 0); canvas height (default 320)                                                                                                                                                                                                                                                                                             |

## Pick the chart

The destination decides a form the reader names. In a doc, an ADR or a PR, an asked-for radar, pie, dial, sunburst, treemap or nine-box becomes the row that answers the question (one `barh` per criterion, a `barh`, the Sankey with shares, a 3 × 3 table), and the caption names the form left out. On a slide, in a deck or for a committee, draw the spec the reader asked for.

| The reader asks                                                                                                  | Chart                                                                                                                                                                                                            | Never                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which category is bigger? What share does each take?                                                             | `barh` spec, or `xychart-beta horizontal`, bars sorted by value                                                                                                                                                  | `pie`: on the dark theme its first slice is near-black on black, and slices differ by colour only                                                                                                                 |
| On a slide, in a deck or for a committee, a radar, a pie or a dial is asked for                                  | `radar`, `donut` or `gauge` spec (below): every value written, no colour alone                                                                                                                                   | Mermaid `pie`; a radar past 3 series or 8 axes; a donut past 8 slices or with a slice under 3%; a dial with no target                                                                                             |
| On a slide, in a deck or for a committee, a two-level share or a nine-box is asked for; a Stacey matrix anywhere | `sunburst`, `ninebox` or `stacey` spec (below)                                                                                                                                                                   | a sunburst past two levels or with a slice under 3%; a nine-box whose verdict is a colour only                                                                                                                    |
| What moved a total from A to B?                                                                                  | `waterfall` spec (below)                                                                                                                                                                                         | a stacked bar                                                                                                                                                                                                     |
| How many drop at each stage?                                                                                     | `funnel` spec (below), or the Mermaid flow under Volume through stages                                                                                                                                           | a funnel whose stage grows                                                                                                                                                                                        |
| Several measures against their own target                                                                        | `bullet` spec (below)                                                                                                                                                                                            | one gauge per measure                                                                                                                                                                                             |
| Who gained, who lost between two dates?                                                                          | `slope` spec (below)                                                                                                                                                                                             | a line chart with two points and a legend                                                                                                                                                                         |
| A few headline numbers with their change                                                                         | `kpi` spec (below)                                                                                                                                                                                               | a delta told by colour alone                                                                                                                                                                                      |
| How do two measures relate across items?                                                                         | `scatter` spec, `size` for bubbles (below)                                                                                                                                                                       | a bubble sized by radius; unnamed points past 15                                                                                                                                                                  |
| How are values spread within each group?                                                                         | `box` spec (below)                                                                                                                                                                                               | a bar of the average                                                                                                                                                                                              |
| Which days are busy across months?                                                                               | `calendar` spec (below)                                                                                                                                                                                          | a line of 365 points                                                                                                                                                                                              |
| How does a business process run, who acts and where does it hurt?                                                | `eventstorming` spec (below)                                                                                                                                                                                     | a timeline past 15 notes                                                                                                                                                                                          |
| What share does each part take of a large total?                                                                 | `barh`; on a slide with many parts, the `treemap` spec (below)                                                                                                                                                   | a tile too small for its name                                                                                                                                                                                     |
| How did one measure move over time?                                                                              | `bar` spec (≤ 12 points), `line` spec (more), or `xychart-beta`                                                                                                                                                  | Two series of the same kind in `xychart-beta`: it has no legend                                                                                                                                                   |
| Is the measure above or under a target? (a gauge, a dial, a KPI)                                                 | `bar` spec with `reference` and `focus`, the last periods beside the current one (`charts/gauge-satisfaction.json`), or one `bar` plus one flat `line` in `xychart-beta`                                         | A third series; in a doc, a gauge: an angle reads worse than a length, and one dial hides the trend                                                                                                               |
| How do up to 3 series compare over time?                                                                         | `line` spec: each labelled at its end, with its own dash                                                                                                                                                         | `xychart-beta`: colour alone would tell them apart                                                                                                                                                                |
| Where does the volume go, what adds up to the total, how much at each split?                                     | `sankey` spec: a Sankey diagram, the width is the amount                                                                                                                                                         | `sankey-beta`: its links vanish on the dark theme                                                                                                                                                                 |
| What share does each part take, level by level?                                                                  | `sankey` spec with `share: true`, one stage per level (`charts/quotes-by-partner.json`); past 15 nodes, an overview Sankey plus one `barh` per branch                                                            | In a doc, a sunburst or a treemap: angles and nested areas compare badly, inner rings cannot hold a 12 px label, colour alone tells the slices apart                                                              |
| How much flows from one stage to the next, in a quick sketch?                                                    | A flowchart with the count on each edge (`-->\|"95 %"\|`), or a table                                                                                                                                            |                                                                                                                                                                                                                   |
| How do options compare on two criteria?                                                                          | `quadrantChart` (`time-and-tradeoffs.md`); in three levels per axis (a GE-McKinsey or nine-box matrix), a 3 × 3 table with the verdict in every cell (`time-and-tradeoffs.md`), or the `ninebox` spec on a slide | A nine-box whose cells differ by colour only                                                                                                                                                                      |
| How do options compare on more criteria?                                                                         | A table of scores; to compare, one `barh` per criterion with the options as bars, same order and scale, the best option in `focus` (`charts/model-latency.json`)                                                 | In a doc, a radar: its area depends on the axis order, values cannot be read off a radial axis, overlapping polygons differ by colour only; one chart per option, which leaves the reader comparing across images |
| How do two sets relate, cell by cell? (a correlation matrix, a cross-tab)                                        | `heatmap` spec, ≤ 12 × 12: the value in every cell, the tint for the pattern                                                                                                                                     | A colour scale with no value in the cells; red against green                                                                                                                                                      |
| More than 3 series                                                                                               | Small multiples: one chart per series, same axis range                                                                                                                                                           | One chart where colour alone tells them apart                                                                                                                                                                     |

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

## Options on several criteria

The scores stay in a table; each criterion gets its own `barh`, the options in the same order and the best one in `focus`, so every chart answers "which option wins here?". Where a radar was asked, say so in the caption.

| Criterion | Model A | Model B | Model C |
| --------- | ------: | ------: | ------: |
| Accuracy  |       5 |       4 |       3 |
| Latency   |       2 |       4 |       5 |
| Cost      |       2 |       3 |       5 |

![Latency score by candidate model: Model C answers fastest, Model A trails at 2 out of 5](charts/model-latency.svg)

_One chart per criterion, the models in the same order and on the same scale; a radar was asked for and not drawn, its area depends on the axis order._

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

## Heatmap

A matrix whose pattern is the claim: which factors move together, which pairs stand out. Every cell writes its value, so the tint only shows the pattern and never carries the meaning alone.

![Correlation of home rating factors: surface, rooms and insured value move together, building age barely relates to the others](charts/rating-factor-correlation.svg)

_Blue cells are positive, vermillion cells negative; the deeper the tint, the further from 0. Coefficients are illustrative._

| Field             | Meaning                                                                                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rows`, `columns` | The labels; `columns` defaults to `rows`, a square matrix                                                                                                   |
| `values`          | One array per row, one number per column                                                                                                                    |
| `center`          | Diverging scale around this value (`0` for a correlation): blue above, vermillion below. Omit for one hue that deepens from the lowest to the highest value |
| `min`, `max`      | The ends of the scale, when the data does not reach them                                                                                                    |

- At most 12 × 12, and every label and value must fit its cell: above that, split into small multiples or keep the table.
- Four tint steps per side: the linter caps a tint at alpha `40`, so the values in the cells stay the exact reading.
- `--table` prints the matrix: paste it under the image.

## Radar, donut and gauge

Forms a reader often expects, for a slide, a deck or a committee. In a doc, the bar charts above answer even when one of these is asked, the caption naming it; on a slide, draw it with its guards: every value is written, each series has its own dash, the focus slice its own colour.

![Candidate models for quote triage: Model A wins on accuracy and context, Model C on latency, cost and residency](charts/model-radar.svg)

_Each axis writes its values in the series order of the legend; the dash, not only the colour, tells the models apart._

![Smartphone market share by brand: Brand A and Brand B sell half of all smartphones](charts/market-donut.svg)

_Every slice is named with its share; only the slice the claim is about is coloured._

![Customer satisfaction: 71% of customers are satisfied, 4 points under the 75% target](charts/satisfaction-gauge.svg)

_The value is written in the centre, the target is a dashed tick, and every band names itself._

| Type    | Fields                                                                        | Guards                                                                                                          |
| ------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `radar` | `categories` (the axes, clockwise from the top), `series` (≤ 3), `max`, `min` | 3 to 8 axes; past that, one `barh` per criterion                                                                |
| `donut` | `categories`, one `series`, `focus`, `unit`                                   | ≤ 8 slices, none under 3% of the total: group them into Others; the label adds the share when `unit` is not `%` |
| `gauge` | `value`, `max`, `min`, `target`, `bands` (`to`, `label`), `unit`              | ≤ 4 bands climbing to `max`; `--table` prints the value and the target                                          |

## Sunburst, nine-box and Stacey matrix

The sunburst and the nine-box are for a slide, a deck or a committee; in a doc, a two-level share is the Sankey with shares and a nine-box the 3 × 3 table of `time-and-tradeoffs.md`. The Stacey matrix fits both.

![Quotes by partner, then by product: Partner A brings 60% of quotes, two thirds for home insurance](charts/partner-sunburst.svg)

_Two levels only: the inner ring names each parent with its share, the outer ring each child; only the focus parent is coloured._

![Where to invest across product lines: Home, Device and Travel deserve investment](charts/product-ninebox.svg)

_Every cell writes its verdict in words; the tint only repeats it._

![Where our projects sit on the Stacey matrix: the AI quote triage is complex](charts/project-stacey.svg)

_Each zone names itself at its edge; projects are placed from 0 to 1 on each axis._

| Type       | Fields                                                                                                                                                  | Guards                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `sunburst` | `children` (inner slices, each with `children` holding `name` and `value`), `focus`                                                                     | ≤ 6 inner, ≤ 16 outer slices, none under 3%; an inner name that does not fit its arc is refused |
| `ninebox`  | `xLevels`, `yLevels` (3 each), `verdicts` (3 × 3 words), `tones` (`good`, `neutral`, `bad` per verdict), `items` (`name`, `x`, `y`), `xTitle`, `yTitle` | ≤ 4 items per cell; a 3 × 3 table in a doc reads as well                                        |
| `stacey`   | `items` (`name`, `certainty`, `agreement`, 0 to 1), `zones`, `axisLabels`, `xTitle`, `yTitle`                                                           | ≤ 8 items                                                                                       |

## Waterfall, funnel, bullet, slope and KPI tiles

![Gross written premium, 2025 to 2026: new partners add 120 k€, churn takes 80 k€](charts/premium-waterfall.svg)

_Every step is signed; rises and falls differ by sign as well as colour. When the steps are small against the totals, the axis starts above 0, the totals carry a cut and a note says where the axis starts._

![From quote request to policy: one quote in five becomes a policy](charts/quote-funnel.svg)

_Bars start on one edge, so lengths compare; each stage writes its count, its share of the first stage and of the previous one._

![Partner API availability against its SLA: Partner A and Partner C miss their target](charts/sla-bullet.svg)

_The bar starts at 0, the target is a vermillion tick taller than the track, and the value and target are written on each row._

![Share of quotes by partner, Q3 to Q4: Partner A gains 6 points](charts/share-slope.svg)

_Every line is named with its value at both ends; only the focus is coloured._

![Quote API, October: volume and conversion rise, latency rises too](charts/api-kpi.svg)

_Each change is signed and named better or worse, the arrow only repeats it._

| Type        | Fields                                                                                       | Guards                                 |
| ----------- | -------------------------------------------------------------------------------------------- | -------------------------------------- |
| `waterfall` | `start` (`label`, `value`), `steps` (`label`, `value` signed), `end`, `unit`                 | ≤ 12 steps, none 0                     |
| `funnel`    | `categories` (stages), one `series`, `focus`, `unit`                                         | 2 to 8 stages, none growing            |
| `bullet`    | `rows` (`label`, `value`, `target`), `max`, `bands` (≤ 3, `to`, `label`), `unit`             | values and targets between 0 and `max` |
| `slope`     | `categories` (the two dates), `series` (`name`, two values), `focus`, `unit`                 | two points, ≤ 10 lines                 |
| `kpi`       | `tiles` (`label`, `value`, `unit`, `delta`, `deltaUnit`, `period`, `better`: `up` or `down`) | 1 to 4 tiles; a delta names its period |

## Scatter, box plot, calendar and treemap

![Quote volume against conversion, by partner: Partner A has the most quotes and the best conversion](charts/partner-scatter.svg)

_Every point is named up to 15 points, past that only the focus; a bubble's area, not its radius, carries `size`._

![Billing latency by partner: Partner B is slower and spreads wider](charts/latency-box.svg)

_Each group writes its median and count; the key under the axis reads the box._

![Deployments to production per day, H1 2026: deployments stop at weekends](charts/deploy-calendar.svg)

_Three levels and a written scale; each cell carries its date and value as a tooltip, and `--table` lists them all._

![Premium by product line: Home and Device make two thirds](charts/premium-treemap.svg)

_Areas follow the values; every tile writes its name, value and share, or the spec is refused._

| Type       | Fields                                                                                          | Guards                                                     |
| ---------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `scatter`  | `points` (`name`, `x`, `y`, `size`), `xTitle`, `yTitle`, `xUnit`, `yUnit`, `sizeTitle`, `focus` | ≤ 50 points, `size` on every point or none, unique names   |
| `box`      | `groups` (`name`, `values`), `unit`                                                             | ≤ 8 groups, ≥ 5 values each; outliers beyond 1.5 × the box |
| `calendar` | `from`, `to` (`YYYY-MM-DD`), `values` (date → number), `unit`                                   | ≤ 366 days, every date in range                            |
| `treemap`  | `children` (`name`, `value`), `focus`, `unit`, `height`                                         | ≤ 12 tiles, none under 3%                                  |

## EventStorming

A process-level EventStorming on one timeline, in the colour grammar of the [DDD Crew glossary](https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet): command (blue), domain event (amber, the palette's stand-in for orange), policy (lilac), read model (green), system (grey), hotspot (vermillion, dashed and tilted), and a person for each actor. Each sticky writes its kind on top, so the colour never carries the meaning alone, and the legend names every kind used. Past 5 notes the timeline wraps onto the next band.

![Quote to policy: a partner requests a quote, a policy prices it, the customer accepts and the policy is issued](charts/quote-eventstorming.svg)

| Field  | What                                                                                                                                              | Guards                                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `flow` | `kind` (`command`, `event`, `policy`), `text`, and on a command `actor`, `readModel`; `system` on a command or an event; `hotspot` above any step | ≤ 15 notes; the grammar command → event, event → event/policy/command, policy → command; actor and read model only on a command; every text fits a sticky (4 short lines) |

A big-picture session with dozens of events, or swimlanes per actor, stays on the whiteboard: photograph it, or split the flow by pivotal event into several specs.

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

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/risk.svg" alt="fails" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

## Beyond Mermaid

A chart neither a `chart.mjs` spec nor Mermaid draws (a distribution) is a hand-written SVG (`../svg.md`), never a form the table above refuses: gridlines in the neutral stroke, dashed, 1 px, and the values in a table under the image.
