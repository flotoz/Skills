# Change diagrams

For a PR, a changelog or a migration note: what the change adds, modifies and removes, drawn so the reader sees the kind of every element and what happens to it at a glance. Three channels, each with one meaning:

| Channel                | Says                                            | Values                                                                                                                                                                                                                                                  |
| ---------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fill, stroke and shape | The kind of element                             | actor `([ ])` pink · runtime (Web App, Function, job) rounded blue · code (use case or test `[[ ]]`, adapter or endpoint `[/ /]`) purple · domain (entity, rule, value object) `{{ }}` teal · data `[( )]` green · config or build file, rectangle grey |
| Border and badge       | What the change does to it                      | `＋` new: solid 2.5 px · `✎` changed: dashed 2 px · `❌` removed: dotted 1.5 px, and every edge into it ends in a cross `--x` · unchanged: 1 px. Frames draw at 1.5 px, so a group never looks lighter than what it holds                               |
| Line style and colour  | The interaction, and what the change does to it | `-->` sync call · `-.->` async or conditional · `--o` configures, inherits · `--x` removed; green thick new, vermillion dashed removed, grey unchanged                                                                                                  |

- **Two names per element**: the business name on line 1 (`Quote store`), the technical one on line 2 (`PostgreSQL`).
- **Frames**: a bounded context is a solid teal-tinted `subgraph` (`Quotation context · core`); a deployable, a cloud, a folder or a solution is dashed grey. A folder frame states an inheritance without an arrow (`AcmeApi/ inherits Directory.Build.props`).
- **Two bends at most per edge**: `render.sh` fails an edge that bends more than twice. Start every change diagram with the `NETWORK_SIMPLEX` frontmatter below, then reorder the declarations, move a node across a frame, or flip `LR`/`TD`. An edge to a `subgraph` lands on one of its nodes: never draw one.
- **No emoji in a box or a frame title**: colour, shape and legend already tell the kind, and an emoji glyph reads poorly next to the text (its own colours, small, drawn differently on each OS). The only symbol in a box is its change badge.
- **Legend**, only when it helps: the diagram uses two kinds or more, or a border or an arrow its labels do not explain; one kind with badged labels needs none. Then a closed `<details>` fold summarised `<sub>Legend</sub>` under the diagram, following section 5's takeaway-only italic caption, holding one chip of `legend/` per kind, change and arrow the diagram uses, none it does not: `<img src="legend/code.svg" alt="code" height="20"> <img src="legend/new.svg" alt="added in this PR" height="20"> <img src="legend/arrow-new.svg" alt="call added" height="20">`, each an image tag 20 px high (`height="20"`): a chip has no size of its own, and a Markdown image would stretch to the page width. In a repository doc link each chip by its path; in a PR body, by its absolute URL, `https://github.com/flotoz/Skills/blob/main/plugins/illustrate-it/skills/illustrate-it/references/patterns/legend/<chip>.svg?raw=true`: the chips are a public contract, never rename or move them. A `<sub>` line after the fold holds only what this diagram adds (a frame, a slanted box). Never draw the legend inside the Mermaid diagram: Mermaid gives every box a minimum width, so a legend row is as large as the diagram.

This is the one picture where colour answers the kind and not the emphasis (`../palette.md`): the change is told by the border, the badge and the line, never by the hue alone.

## Pick the view by the reviewer's question

| The reviewer asks                                                 | View               |
| ----------------------------------------------------------------- | ------------------ |
| Which classes, rules and adapters move, in which bounded context? | Ports and adapters |
| What behaves differently now?                                     | Before and after   |
| What runs where: Web Apps, stores, settings, partners?            | Container map      |
| In what order do the calls happen now?                            | Sequence by zone   |
| Which settings moved from where to where?                         | Settings matrix    |
| What inherits what (build files, base classes, folders)?          | Inheritance frame  |

One view per PR: the one whose question the change raises first. A documentation-only change, a version bump or a rename draws none.

## Ports and adapters

The change lives inside one service: its use cases, domain rules and adapters.

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
flowchart LR
  accTitle: Get quote, ports and adapters after the change
  accDescr: The use case now chooses between a renamed Cosmos reader and a new Postgres reader, which cleans the raw input dates so both stores answer the same body; the DRAFT 502 is gone.
  endpoint("Get quote endpoint<br/>GetQuoteEndpointV1")
  draft502(["❌ DRAFT 502<br/>DraftWorkspace exception"])
  subgraph core["Quotation context · core"]
    direction TB
    source{{"Read source<br/>QuoteReadSource"}}
    usecase[["Get a quote<br/>GetQuoteUseCase"]]
    cleaned{{"Cleaned input<br/>CleanedPayload"}}
  end
  subgraph driven["Driven adapters"]
    direction TB
    cosmosReader[/"Cosmos reader<br/>CosmosQuoteRetrievalAdapter"/]
    postgresReader[/"Postgres reader<br/>PostgresQuoteRetrievalAdapter"/]
  end
  endpoint -->|"runs"| usecase
  endpoint --x|"❌ no longer maps"| draft502
  usecase -->|"asks"| source
  usecase -->|"Cosmos"| cosmosReader
  usecase -->|"＋ Postgres"| postgresReader
  cleaned -->|"＋ pads dates for"| postgresReader
  class endpoint host
  class usecase,cosmosReader,postgresReader,draft502 code
  class source,cleaned domain
  class endpoint,usecase,cosmosReader changed
  class source,cleaned,postgresReader added
  class draft502 removed
  style core fill:#0E8A8A0D,stroke:#0E8A8A,stroke-width:1.5px
  style driven fill:#8B949E0D,stroke:#8B949E,stroke-width:1.5px,stroke-dasharray:6 4
  linkStyle 0,2,3 stroke:#8B949E,stroke-width:1.5px
  linkStyle 1 stroke:#D55E00,stroke-width:2px,stroke-dasharray:3 3
  linkStyle 4,5 stroke:#009E73,stroke-width:2.5px
  classDef actor fill:#CC79A726,stroke:#CC79A7,stroke-width:1.5px,rx:6,ry:6
  classDef host fill:#0072B226,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef code fill:#8957E526,stroke:#8957E5,stroke-width:1.5px,rx:6,ry:6
  classDef domain fill:#0E8A8A26,stroke:#0E8A8A,stroke-width:1.5px,rx:6,ry:6
  classDef data fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef config fill:#8B949E26,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef same stroke-width:1px
  classDef added stroke-width:2.5px
  classDef changed stroke-width:2px,stroke-dasharray:6 3
  classDef removed stroke-width:1.5px,stroke-dasharray:2 3
```

<details><summary><sub>Legend</sub></summary>

<img src="legend/runtime.svg" alt="runtime" height="20"> <img src="legend/code.svg" alt="code" height="20"> <img src="legend/adapter.svg" alt="adapter" height="20"> <img src="legend/domain.svg" alt="domain" height="20"> <img src="legend/new.svg" alt="added in this PR" height="20"> <img src="legend/changed.svg" alt="changed in this PR" height="20"> <img src="legend/removed.svg" alt="removed in this PR" height="20"> <img src="legend/arrow-call.svg" alt="call" height="20"> <img src="legend/arrow-new.svg" alt="call added" height="20"> <img src="legend/arrow-removed.svg" alt="call removed" height="20">

</details>

<sub>The teal frame is the bounded context.</sub>

## Before and after

The behaviour changes: the same skeleton twice, the old frame dashed vermillion, the new one solid green.

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
flowchart LR
  accTitle: Quote read, before and after
  accDescr: Before, every workspace read Cosmos DB and DRAFT failed with a 502; after, a setting per workspace chooses the store and DRAFT always reads PostgreSQL.
  subgraph before["Before"]
    direction TB
    b_api("BillingApi") -->|"every workspace"| b_cosmos[("Cosmos DB<br/>Quotes")]
    b_api -->|"DRAFT"| b_fail(["❌ 502"])
  end
  subgraph after["After"]
    direction TB
    a_setting["Quotes:Read:Workspace"] --o|"picks"| a_api("BillingApi")
    a_api -->|"LIVE, SANDBOX"| a_cosmos[("Cosmos DB")]
    a_api -->|"＋ DRAFT · or Postgres"| a_pg[("PostgreSQL")]
  end
  before ~~~ after
  class b_api,a_api host
  class b_cosmos,a_cosmos,a_pg data
  class a_setting config
  class b_fail code
  class b_api,b_cosmos,a_cosmos same
  class b_fail removed
  class a_api changed
  class a_setting,a_pg added
  style before fill:#D55E000D,stroke:#D55E00,stroke-width:1.5px,stroke-dasharray:6 4
  style after fill:#009E730D,stroke:#009E73,stroke-width:1.5px
  linkStyle 0 stroke:#8B949E,stroke-width:1.5px
  linkStyle 1 stroke:#D55E00,stroke-width:2px,stroke-dasharray:3 3
  linkStyle 2,4 stroke:#009E73,stroke-width:2.5px
  linkStyle 3 stroke:#8B949E,stroke-width:1.5px
  classDef actor fill:#CC79A726,stroke:#CC79A7,stroke-width:1.5px,rx:6,ry:6
  classDef host fill:#0072B226,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef code fill:#8957E526,stroke:#8957E5,stroke-width:1.5px,rx:6,ry:6
  classDef domain fill:#0E8A8A26,stroke:#0E8A8A,stroke-width:1.5px,rx:6,ry:6
  classDef data fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef config fill:#8B949E26,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef same stroke-width:1px
  classDef added stroke-width:2.5px
  classDef changed stroke-width:2px,stroke-dasharray:6 3
  classDef removed stroke-width:1.5px,stroke-dasharray:2 3
```

<details><summary><sub>Legend</sub></summary>

<img src="legend/runtime.svg" alt="runtime" height="20"> <img src="legend/data.svg" alt="data" height="20"> <img src="legend/config.svg" alt="config, docs" height="20"> <img src="legend/new.svg" alt="added in this PR" height="20"> <img src="legend/changed.svg" alt="changed in this PR" height="20"> <img src="legend/removed.svg" alt="removed in this PR" height="20"> <img src="legend/unchanged.svg" alt="untouched" height="20"> <img src="legend/arrow-call.svg" alt="call" height="20"> <img src="legend/arrow-new.svg" alt="call added" height="20"> <img src="legend/arrow-removed.svg" alt="call removed" height="20"> <img src="legend/arrow-configures.svg" alt="configures" height="20">

</details>

<sub>Left frame: before; right frame: after.</sub>

## Container map

What runs where: one dashed frame per cloud or subscription, business names first.

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
flowchart LR
  accTitle: GET /v1/quotes picks its store per workspace
  accDescr: A new app setting per workspace lets BillingApi read quotes from PostgreSQL instead of Cosmos DB; DRAFT always reads PostgreSQL, LIVE and SANDBOX keep Cosmos DB until the setting flips.
  partner(["Partner<br/>quote API client"])
  subgraph azure["Azure · Billing prod"]
    pricer("BillingApi<br/>Linux Web App")
    settings["Read source<br/>Quotes:Read:Workspace"]
    cosmos[("Quote archive<br/>Cosmos DB")]
    postgres[("Quote store<br/>PostgreSQL")]
  end
  partner -->|"GET /v1/quotes · HTTPS"| pricer
  settings --o|"＋ picks the store"| pricer
  pricer -->|"LIVE, SANDBOX · default"| cosmos
  pricer -->|"＋ DRAFT, or when Postgres"| postgres
  class partner actor
  class pricer host
  class settings config
  class cosmos,postgres data
  class partner,cosmos same
  class pricer changed
  class settings,postgres added
  style azure fill:#8B949E0D,stroke:#8B949E,stroke-width:1.5px,stroke-dasharray:6 4
  linkStyle 0,2 stroke:#8B949E,stroke-width:1.5px
  linkStyle 1,3 stroke:#009E73,stroke-width:2.5px
  classDef actor fill:#CC79A726,stroke:#CC79A7,stroke-width:1.5px,rx:6,ry:6
  classDef host fill:#0072B226,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef code fill:#8957E526,stroke:#8957E5,stroke-width:1.5px,rx:6,ry:6
  classDef domain fill:#0E8A8A26,stroke:#0E8A8A,stroke-width:1.5px,rx:6,ry:6
  classDef data fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef config fill:#8B949E26,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef same stroke-width:1px
  classDef added stroke-width:2.5px
  classDef changed stroke-width:2px,stroke-dasharray:6 3
  classDef removed stroke-width:1.5px,stroke-dasharray:2 3
```

<details><summary><sub>Legend</sub></summary>

<img src="legend/actor.svg" alt="actor" height="20"> <img src="legend/runtime.svg" alt="runtime" height="20"> <img src="legend/config.svg" alt="config, docs" height="20"> <img src="legend/data.svg" alt="data" height="20"> <img src="legend/new.svg" alt="added in this PR" height="20"> <img src="legend/changed.svg" alt="changed in this PR" height="20"> <img src="legend/unchanged.svg" alt="untouched" height="20"> <img src="legend/arrow-call.svg" alt="call" height="20"> <img src="legend/arrow-new.svg" alt="call added" height="20"> <img src="legend/arrow-configures.svg" alt="configures" height="20">

</details>

<sub>The round end configures.</sub>

## Sequence by zone

The order matters: one `box` per zone tinted with its kind's colour, the new path in a green `rect`, `＋` and `❌` in the messages and notes. GitHub cannot colour a participant: its zone's tint carries the kind.

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
sequenceDiagram
  accTitle: GET /v1/quotes, one read
  accDescr: The use case reads the workspace setting, then reads Cosmos DB or, new, PostgreSQL, whose raw input it cleans so the partner gets the same body.
  autonumber
  box rgba(204, 121, 167, 0.14) Partner
    participant partner as Partner
  end
  box rgba(0, 114, 178, 0.14) BillingApi · Web App
    participant endpoint as Endpoint
    participant useCase as GetQuoteUseCase
  end
  box rgba(0, 158, 115, 0.14) Stores
    participant cosmos as Cosmos DB
    participant postgres as PostgreSQL
  end
  partner->>endpoint: GET /v1/quotes · HTTPS
  endpoint->>useCase: get quote (workspace)
  Note over useCase: ＋ reads Quotes:Read:Workspace
  alt LIVE or SANDBOX on Cosmos (default)
    useCase->>cosmos: read document
    cosmos-->>useCase: cleaned input
  else ＋ DRAFT, or workspace on Postgres
    rect rgba(0, 158, 115, 0.16)
      useCase->>postgres: SELECT quotes.quote
      postgres-->>useCase: raw input
      Note over useCase: ＋ CleanedPayload pads dates
    end
  end
  useCase-->>endpoint: quote
  endpoint-->>partner: 200 · same body either store
```

<sub>Pink zone: the partner; blue: the Web App; green: the stores. The green band is the new path.</sub>

## Settings matrix

Settings move between files: a table, one row per setting, one column per project, each cell one line of the diff. Past ~8 columns, split it.

| Setting         | LivingDocs   | StandardEnforcer | ArchitectureTest | StandardEnforcer.Test |
| --------------- | ------------ | ---------------- | ---------------- | --------------------- |
| TargetFramework | ❌ inherited | ■ netstandard2.0 |                  | ❌ inherited          |
| Nullable        | ❌ inherited | ❌ inherited     |                  | ❌ inherited          |
| IsTestProject   |              |                  | ＋ group         | ❌ → group            |
| IsPackable      |              | ■ kept           | ❌ → group       | ＋ group              |

<sub>❌ copy removed, now inherited · ＋ gained from the new group · ■ own setting kept.</sub>

## Inheritance frame

A folder frame says what inherits what, so the only arrow left is the change.

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
flowchart LR
  accTitle: AcmeApi build settings, one source each
  accDescr: Every project under AcmeApi inherits Directory.Build.props; the csproj copies of its settings are removed and a new group gives the four test projects IsTestProject and IsPackable by name.
  subgraph folder["AcmeApi/ inherits Directory.Build.props"]
    direction LR
    subgraph build["Directory.Build.props"]
      direction TB
      common["Common settings<br/>TargetFramework, Nullable…"]
      testGroup["＋ Test projects group<br/>name ends with Test"]
    end
    subgraph projects["9 projects"]
      direction TB
      tools[["✎ LivingDocs, StandardEnforcer<br/>❌ 6 copied lines"]]
      app("AcmeApi<br/>Web API")
      tests[["✎ 4 test projects<br/>❌ 11 copied lines"]]
    end
  end
  testGroup ==>|"＋ IsTestProject, IsPackable"| tests
  class common,testGroup config
  class app host
  class tools,tests code
  class common,app same
  class testGroup added
  class tools,tests changed
  style folder fill:#0072B20D,stroke:#0072B2,stroke-width:1.5px,stroke-dasharray:6 4
  style build fill:#8B949E0D,stroke:#8B949E,stroke-width:1.5px
  style projects fill:#8B949E0D,stroke:#8B949E,stroke-width:1.5px,stroke-dasharray:6 4
  linkStyle 0 stroke:#009E73,stroke-width:2.5px
  classDef actor fill:#CC79A726,stroke:#CC79A7,stroke-width:1.5px,rx:6,ry:6
  classDef host fill:#0072B226,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef code fill:#8957E526,stroke:#8957E5,stroke-width:1.5px,rx:6,ry:6
  classDef domain fill:#0E8A8A26,stroke:#0E8A8A,stroke-width:1.5px,rx:6,ry:6
  classDef data fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef config fill:#8B949E26,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef same stroke-width:1px
  classDef added stroke-width:2.5px
  classDef changed stroke-width:2px,stroke-dasharray:6 3
  classDef removed stroke-width:1.5px,stroke-dasharray:2 3
```

<details><summary><sub>Legend</sub></summary>

<img src="legend/config.svg" alt="config, docs" height="20"> <img src="legend/runtime.svg" alt="runtime" height="20"> <img src="legend/code.svg" alt="code" height="20"> <img src="legend/new.svg" alt="added in this PR" height="20"> <img src="legend/changed.svg" alt="changed in this PR" height="20"> <img src="legend/unchanged.svg" alt="untouched" height="20"> <img src="legend/arrow-new.svg" alt="call added" height="20">

</details>

<sub>A frame holds what inherits from it; ❌ counts the lines removed.</sub>

## Classes

Paste the classes you use at the end of the diagram. A kind class sets the hue, a change class only the border, so `class x data,added` reads « new data store ».

```text
  classDef actor fill:#CC79A726,stroke:#CC79A7,stroke-width:1.5px,rx:6,ry:6
  classDef host fill:#0072B226,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef code fill:#8957E526,stroke:#8957E5,stroke-width:1.5px,rx:6,ry:6
  classDef domain fill:#0E8A8A26,stroke:#0E8A8A,stroke-width:1.5px,rx:6,ry:6
  classDef data fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef config fill:#8B949E26,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef same stroke-width:1px
  classDef added stroke-width:2.5px
  classDef changed stroke-width:2px,stroke-dasharray:6 3
  classDef removed stroke-width:1.5px,stroke-dasharray:2 3
```

Edges: `linkStyle <n> stroke:#009E73,stroke-width:2.5px` for a new one, `linkStyle <n> stroke:#D55E00,stroke-width:2px,stroke-dasharray:3 3` for a removed one, `linkStyle <n> stroke:#8B949E,stroke-width:1.5px` otherwise.
