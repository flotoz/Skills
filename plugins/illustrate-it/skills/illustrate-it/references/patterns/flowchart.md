# Flowchart templates

Copy the closest template, then replace its content with what the code says. `render.sh` on this file must stay green.

## Architecture: what talks to what (C4 container)

One `subgraph` per trust or deployment boundary, one shape per kind of component, verb + protocol on edges.

```mermaid
flowchart LR
  accTitle: Quote request path through BillingAPI
  accDescr: A partner request crosses APIM into BillingAPI, which prices from the Redis tariff cache and reaches Cosmos DB only on a cache miss. Quotes leave asynchronously through Service Bus.

  partner@{ shape: stadium, label: "Partner" }

  subgraph azure["Azure · Billing"]
    direction LR
    apim["APIM<br/>auth + quota"]
    billingApi["BillingAPI<br/>.NET"]
    redis@{ shape: cyl, label: "Redis<br/>tariff cache" }
    cosmos@{ shape: cyl, label: "Cosmos DB<br/>tariffs" }
    bus@{ shape: das, label: "Service Bus" }
    fileExport["FileExport"]
  end

  partner -->|"POST /quotes · HTTPS"| apim
  apim -->|forwards| billingApi
  billingApi -->|"reads (hit)"| redis
  billingApi -.->|reads on miss| cosmos
  billingApi -.->|publishes QuoteCreated| bus
  bus -.->|consumes| fileExport

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef context fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  class billingApi focus
  class partner,bus,fileExport context
  style azure fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  linkStyle default stroke-width:1.5px
  linkStyle 0,1,2 stroke:#0072B2,stroke-width:2.5px
```

_The blue node is the service the document is about and the blue edges its hot path; dashed arrows are asynchronous or conditional, and the shape tells the kind: cylinders store, the tube is a queue._

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/context.svg" alt="context, read last" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

Shapes (`id@{ shape: …, label: "…" }`): `rect` service · `cyl` store · `das` / `h-cyl` queue · `stadium` actor, start, end · `hex` third party · `diam` decision · `doc` / `docs` file · `fr-rect` subprocess · `bolt` failure.

## Before / after: what an option changes

Both states on the same skeleton and in the same node order; highlight only the difference. `before ~~~ after` is an invisible link that keeps the panels side by side.

```mermaid
flowchart LR
  accTitle: Moving tariff reads behind a cache
  accDescr: Today every quote reads Cosmos DB. After the change, BillingAPI reads Redis first and reaches Cosmos DB only on a miss, which removes Cosmos from the hot path.

  subgraph before["Before"]
    direction LR
    apiBefore["BillingAPI"] -->|"✗ reads every quote"| cosmosBefore@{ shape: cyl, label: "Cosmos DB" }
  end

  subgraph after["After"]
    direction LR
    apiAfter["BillingAPI"] -->|"reads (hit)"| redisAfter@{ shape: cyl, label: "＋ Redis" }
    apiAfter -.->|reads on miss| cosmosAfter@{ shape: cyl, label: "Cosmos DB" }
  end

  before ~~~ after

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef added fill:#009E731A,stroke:#009E73,stroke-width:2.5px,rx:6,ry:6
  class redisAfter added
  style before fill:#8B949E0D,stroke:#8B949E,stroke-dasharray:4 4
  style after fill:#8B949E0D,stroke:#8B949E,stroke-dasharray:4 4
  linkStyle 0 stroke:#D55E00,stroke-width:2px,stroke-dasharray:3 3
  linkStyle 1 stroke:#009E73,stroke-width:2.5px
```

_The dotted vermillion arrow is the read the change removes from the hot path; the thick green node marked ＋ and its edge are new._

<details><summary><sub>Legend</sub></summary>

<img src="legend/new.svg" alt="added in this PR" height="20"> <img src="legend/arrow-removed.svg" alt="call removed" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

## Decision flow: what are the steps

Left to right, one decision per diamond, outcomes as edge labels, named exit states: ELK draws diamonds large, so two of them top-down already overflow one screen. A diamond holds a question of at most 3 words (`Partner<br/>active?`): its size grows with the square of its label. Two or more checks that end in the same exit are a gate chain (next template), not a ladder of diamonds.

```mermaid
flowchart LR
  accTitle: Quote eligibility check
  accDescr: A quote is priced only when the partner is active and the product is open. Any other case ends in an explicit rejection reason.

  start@{ shape: stadium, label: "Quote received" }
  partnerActive@{ shape: diam, label: "Partner<br/>active?" }
  productOpen@{ shape: diam, label: "Product<br/>open?" }
  price["Price the quote"]
  rejectPartner@{ shape: stadium, label: "403 partner inactive" }
  rejectProduct@{ shape: stadium, label: "422 product closed" }
  done@{ shape: stadium, label: "201 quote" }

  start --> partnerActive
  partnerActive -->|yes| productOpen
  partnerActive -->|no| rejectPartner
  productOpen -->|yes| price
  productOpen -->|no| rejectProduct
  price --> done

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  classDef risk fill:#D55E0026,stroke:#D55E00,stroke-width:2.5px,rx:6,ry:6
  class price focus
  class rejectPartner,rejectProduct risk
```

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/risk.svg" alt="fails" height="20">

</details>

## Gate chain: checks that share one exit

Three or more checks in a row that all end in the same failure (guard clauses, preconditions, a release gate) are one decision, not N diamonds. Group the checks in a `subgraph`, number them in order, and leave it by two edges only: `all pass` and `any fails`. A diamond per check grows with the square of its label and sends N `no` edges across the page to the same node.

```mermaid
flowchart LR
  accTitle: Closing a migration spec
  accDescr: DONE mode writes the Migration record only when all four read-only checks pass. Any failed check prints NOT CLOSED and writes nothing.

  run@{ shape: stadium, label: "/run-migration-workflow<br/>spec DONE" }

  subgraph checks["Read-only checks, in order"]
    direction TB
    status["① status is<br/>implemented"]
    increments["② increments checked<br/>on origin/main"]
    prs["③ increment PRs<br/>merged"]
    parity["④ last remote proof<br/>parity=ok"]
    status --> increments --> prs --> parity
  end

  record["Write Migration record<br/>move spec to done/"]
  closePr@{ shape: stadium, label: "✓ Ask close PR" }
  notClosed@{ shape: stadium, label: "✗ NOT CLOSED<br/>nothing written" }

  run --> checks
  checks -->|all pass| record
  record --> closePr
  checks -.->|any fails| notClosed

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  classDef risk fill:#D55E0026,stroke:#D55E00,stroke-width:2.5px,rx:6,ry:6
  class record focus
  class notClosed risk
  style checks fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  linkStyle default stroke-width:1.5px
  linkStyle 6 stroke:#D55E00,stroke-width:2px
```

_The checks run in order and stop at the first failure; the dashed red path is the only exit, and it writes nothing._

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/risk.svg" alt="fails" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

## Workflow: who does what

The role rides in each step's second line. Never draw swimlanes as one `subgraph` per role: Mermaid lays them out of order and the hand-offs cross. When the hand-offs between roles are the claim, draw a `sequenceDiagram` instead (`sequence.md`): its participants are the lanes.

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
flowchart TD
  accTitle: Tariff release workflow
  accDescr: An actuary submits a tariff, the billing team validates it in staging, and only an approved tariff is published to production. A rejected tariff goes back to the actuary.

  submit@{ shape: stadium, label: "Submit tariff<br/>Actuary" }
  validate["Validate in staging<br/>Billing team"]
  approved@{ shape: diam, label: "Approved?" }
  fix["Fix tariff<br/>Actuary"]
  publish["Publish to production<br/>BillingAPI · automatic"]
  live@{ shape: stadium, label: "Tariff live" }

  submit -->|uploads| validate
  validate --> approved
  approved -->|yes| publish
  approved -.->|"✗ no"| fix
  fix -.->|resubmits| validate
  publish --> live

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  class approved focus
  linkStyle default stroke-width:1.5px
```

_The second line of each step names who does it; the dashed path is the rejection loop._

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

## Status and levels: what passes, how far along

A status picture colours the verdict and tags it (`✓`, `⚠`, `✗`); a level picture deepens one hue and names the level (`L1`…`L4`). Never both in one picture (`../palette.md`). Levels of unrelated things sit in a row of invisible links (`~~~`): an arrow would claim they talk to each other.

```mermaid
flowchart LR
  accTitle: Release gate status
  accDescr: Build and tests pass, coverage is just under its threshold, and the security scan fails, so the release is blocked.

  build["✓ build"]
  tests["✓ tests"]
  coverage["⚠ coverage 79%"]
  scan["✗ security scan"]
  build --> tests --> coverage --> scan

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef good fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef warning fill:#B07D0026,stroke:#B07D00,stroke-width:1.5px,rx:6,ry:6
  classDef risk fill:#D55E0026,stroke:#D55E00,stroke-width:2.5px,rx:6,ry:6
  class build,tests good
  class coverage warning
  class scan risk
```

_Green ✓ passes, amber ⚠ is under its threshold, vermillion ✗ blocks the release._

<details><summary><sub>Legend</sub></summary>

<img src="legend/good.svg" alt="passes" height="20"> <img src="legend/warning.svg" alt="at risk" height="20"> <img src="legend/risk.svg" alt="fails" height="20">

</details>

```mermaid
flowchart LR
  accTitle: Observability maturity
  accDescr: BillingAPI heals itself, AcmeApi alerts, ContractApi is monitored, and FileExport still relies on manual checks.

  l1["L1 · manual<br/>FileExport"]
  l2["L2 · monitored<br/>ContractApi"]
  l3["L3 · alerted<br/>AcmeApi"]
  l4["L4 · self-healing<br/>BillingAPI"]
  l1 ~~~ l2 ~~~ l3 ~~~ l4

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef step1 fill:#0072B20D,stroke:#0072B2,stroke-width:1px,rx:6,ry:6
  classDef step2 fill:#0072B21F,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef step3 fill:#0072B230,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef step4 fill:#0072B240,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  class l1 step1
  class l2 step2
  class l3 step3
  class l4 step4
```

_The deeper the blue, the higher the level; each box names its level._

## Concept map: how ideas relate

Where a knowledge graph or a mind map is asked, read the ideas left to right, from the sources to the outcome, the central concept in `focus`. Every edge carries a verb, so the map states facts rather than proximity; an example or a check is a dashed edge.

```mermaid
flowchart LR
  accTitle: How RAG concepts relate
  accDescr: RAG retrieves chunks from a vector database filled with embeddings, then generates the answer with a language model behind an AI gateway.

  chunking["Chunking"]
  embeddings["Embeddings"]
  vectorDb@{ shape: cyl, label: "Vector database" }
  milvus["Milvus"]
  hybridSearch["Hybrid search"]
  rag["RAG"]
  gateway["AI gateway"]
  llm["Language model"]
  evaluation["Evaluation"]

  chunking -->|feeds| embeddings
  embeddings -->|stored in| vectorDb
  milvus -.->|example of| vectorDb
  vectorDb -->|retrieved by| rag
  hybridSearch -->|ranks for| rag
  rag -->|prompts through| gateway
  gateway -->|routes to| llm
  evaluation -.->|scores| rag

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px
  class rag focus
  linkStyle default stroke-width:1.5px
```

_Dashed edges are an example or a check, not a step of the flow; the highlighted node is the concept the map explains._

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

## Layout tricks

- Crossing edges: reorder declarations (ELK, like dagre, places nodes in declaration order), move a node in or out of a `subgraph`, or force a rank with `a ~~~ b`.
- A `subgraph` keeps its own `direction` only when no edge enters an inner node; link to the subgraph id instead.
- Nodes with no edge between them share a rank, and a rank lines up across the direction: in a `TD` diagram they form a row, in `LR` a column. To lay unconnected nodes side by side in a `TD` diagram, use `direction TB`, not `LR`.
- Long edge label: `<br/>`, 3–5 words per line.
- Narrow page (ADR, ~900 px column): prefer `TD` for a workflow; a decision flow stays `LR`, since ELK diamonds stack too tall.
- Many edges into one node: declare the target last so they fan in from one side. Three or more with the same label (`no`, `fails`) are one exit: draw it once from a `subgraph` (gate chain).
- `linkStyle <n>` counts every link, `~~~` and the links inside a `subgraph` included.
