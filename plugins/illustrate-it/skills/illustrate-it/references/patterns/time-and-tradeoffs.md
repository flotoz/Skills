# Time and trade-off templates

Copy the closest template, then replace its content with what the code says. `render.sh` on this file must stay green.

## Timeline: narrative of events

The colon separates a period from its events: write `09.02`, never `09:02`.

```mermaid
timeline
  accTitle: Incident timeline
  accDescr: Detection took 12 minutes and mitigation 25 more. Most of the impact came before the alert fired.
  title Quote API outage (UTC)
  section Impact
    09.02 : Error rate climbs
    09.14 : Datadog alert fires
  section Response
    09.20 : Rollback started
    09.39 : Error rate back to baseline
  section Follow-up
    10.30 : Post-mortem opened
```

## Gantt: durations and overlap

`todayMarker off`, because the marker goes stale in a committed doc.

```mermaid
gantt
  accTitle: Tariff cache rollout
  accDescr: The cache ships behind a flag, then partners move over in two waves. The Cosmos throughput reduction waits until both waves are done.
  dateFormat YYYY-MM-DD
  axisFormat %d %b
  todayMarker off
  section Build
    Cache behind flag      :done,    build, 2026-10-01, 5d
  section Rollout
    Wave 1 partners        :active,  wave1, after build, 4d
    Wave 2 partners        :         wave2, after wave1, 4d
  section Cleanup
    Lower Cosmos RU/s      :crit,    after wave2, 2d
```

## Quadrant: trade-off on two axes

```mermaid
quadrantChart
  accTitle: Caching options
  accDescr: Redis gives the best latency for a moderate effort. In-memory caching is cheaper to build but does not survive a scale-out.
  title Caching options
  x-axis Low effort --> High effort
  y-axis Low gain --> High gain
  quadrant-1 Plan it
  quadrant-2 Do it now
  quadrant-3 Skip
  quadrant-4 Avoid
  Redis: [0.45, 0.85]
  In-memory: [0.2, 0.55]
  Cosmos integrated cache: [0.7, 0.6]
```

## Nine-box: two axes in three levels

A GE-McKinsey matrix, a talent nine-box: Mermaid has no 3 × 3 grid and `quadrantChart` stops at four cells, so draw a table. On a slide, or when the reader expects the grid itself, the `chart.mjs` `ninebox` spec draws it with the verdict in every cell (`chart.md`). The verdict is written in every cell, before the items it applies to, so colour never carries it.

| Market attractiveness ↓ · Business strength → | High                   | Medium                        | Low                   |
| --------------------------------------------- | ---------------------- | ----------------------------- | --------------------- |
| **High**                                      | **Invest** · Home      | **Invest** · Device           | **Selective** · Pet   |
| **Medium**                                    | **Invest** · Travel    | **Selective** · Motor add-ons | **Harvest** · Legal   |
| **Low**                                       | **Selective** · Rental | **Harvest** · Bike            | **Harvest** · Wedding |

_Each cell names its strategy first, then the product lines in it; the axes read from high to low, as the reader scans from the top left._
