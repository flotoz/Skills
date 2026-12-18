# Modelling notation templates

For a reader who asks for a named notation: a UML class or use case diagram, a Merise conceptual model (MCD) or processing model (MCT), an Event Modeling blueprint, an EventStorming board, a strategic DDD context map or Core Domain Chart. Mermaid draws all of them natively or through a `flowchart`, so they stay in the `.md`. Copy the closest template, then replace its content with what the code says. `render.sh` on this file must stay green.

UML sequence, state and activity diagrams are in `sequence.md`, `state-and-data.md` and `flowchart.md`; a Merise logical model (MLD) is the `erDiagram` of `state-and-data.md`.

## UML class diagram

Only the classes and members the document discusses; visibility `+ - #`; the relationship kind is the arrow (`<|--` inheritance, `*--` composition, `o--` aggregation, `-->` association, `..>` dependency), with its multiplicity in quotes and a verb as label.

```mermaid
classDiagram
  accTitle: Policy domain classes
  accDescr: A policy is composed of the coverages it includes and is held by one customer. Motor and home policies specialise it; the premium calculator depends on the tariff.

  class Policy {
    +Guid Id
    +Date StartDate
    +Money Premium()
  }
  class Coverage {
    +string Code
    +Money Limit
  }
  class Customer {
    +Guid Id
    +string Name
  }
  class MotorPolicy
  class HomePolicy
  class PremiumCalculator {
    +Money Compute(Policy policy)
  }
  class Tariff

  Customer "1" --> "0..*" Policy : holds
  Policy "1" *-- "1..*" Coverage : includes
  Policy <|-- MotorPolicy
  Policy <|-- HomePolicy
  PremiumCalculator ..> Tariff : reads

  style Policy fill:#0072B233,stroke:#0072B2,stroke-width:2.5px
```

_The highlighted class is the one the document changes; a filled diamond is a composition, a hollow triangle an inheritance, a dashed arrow a dependency._

## Merise conceptual model (MCD)

An `erDiagram` with the Merise cardinalities `(min,max)` of each side written in the relationship label, read left entity first. An association that carries data (a date, a limit) becomes an entity of its own, named by a noun, linked `(1,1)` to each side: Mermaid has no association bubble.

```mermaid
erDiagram
  accTitle: Policy conceptual model, Merise
  accDescr: A customer signs zero to many policies, each signed by exactly one customer. A policy includes coverages through an inclusion that carries the limit of each coverage on that policy.

  CUSTOMER ||--o{ POLICY : "signs (0,n)-(1,1)"
  POLICY ||--|{ INCLUSION : "includes (1,n)-(1,1)"
  COVERAGE ||--o{ INCLUSION : "is included (0,n)-(1,1)"

  CUSTOMER {
    string customer_number PK
    string name
  }
  POLICY {
    string policy_number PK
    date start_date
  }
  INCLUSION {
    decimal limit
    decimal deductible
  }
  COVERAGE {
    string code PK
    string label
  }
```

_Cardinalities read `(min,max)` from the left entity, then from the right one; `INCLUSION` is the association that carries the limit and the deductible._

## UML use case diagram

Mermaid has no use case type: the actors are `stadium` nodes outside the system, the use cases rounded nodes inside its boundary, one plain edge per actor that takes part. `«include»` and `«extend»` are dashed edges with their stereotype.

```mermaid
flowchart LR
  accTitle: Claims portal use cases
  accDescr: A policyholder declares a claim and follows it; declaring always uploads documents. A claims handler assesses the claim, which may extend to an expert appraisal.

  holder@{ shape: stadium, label: "Policyholder" }
  handler@{ shape: stadium, label: "Claims handler" }

  subgraph portal["Claims portal"]
    direction TB
    declare("Declare a claim")
    upload("Upload documents")
    follow("Follow a claim")
    assess("Assess a claim")
    appraise("Request an appraisal")
  end

  holder --- declare
  holder --- follow
  declare -.->|"«include»"| upload
  appraise -.->|"«extend»"| assess
  handler --- assess

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef context fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  class holder,handler context
  class declare focus
  style portal fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
```

_Actors stand outside the dashed system boundary; dashed arrows are `«include»` (always done) and `«extend»` (sometimes done); the highlighted use case is the one the document specifies._

<details><summary><sub>Legend</sub></summary>

<img src="legend/context.svg" alt="context, read last" height="20"> <img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

## Merise processing model (MCT)

Events wait at a synchronisation, which fires one operation; the operation emits results under conditions. Events and results are `stadium` nodes, the synchronisation a `diam` holding its rule (`a AND b`), the operation the focus.

```mermaid
flowchart LR
  accTitle: Claim assessment processing model
  accDescr: Once a claim is declared and its documents received, the assessment runs. It accepts the claim when the policy covers it and rejects it otherwise.

  declared@{ shape: stadium, label: "a · Claim declared" }
  received@{ shape: stadium, label: "b · Documents received" }
  sync@{ shape: diam, label: "a AND b" }
  assess["Assess claim<br/>handler"]
  accepted@{ shape: stadium, label: "✓ Claim accepted" }
  rejected@{ shape: stadium, label: "✗ Claim rejected" }

  declared --> sync
  received --> sync
  sync -->|fires| assess
  assess -->|if covered| accepted
  assess -->|otherwise| rejected

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  classDef risk fill:#D55E0026,stroke:#D55E00,stroke-width:2.5px,rx:6,ry:6
  class assess focus
  class rejected risk
```

_Events are lettered and combined by the synchronisation rule; each result names its emission condition._

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/risk.svg" alt="fails" height="20">

</details>

## Event Modeling blueprint

Mermaid cannot align horizontal lanes, so time runs through slices: one `subgraph` per slice, left to right, each read from screen to command to event. Keep a slice to 2–3 nodes: ELK lays them in one row. The kind is the second line of every label and colour repeats it on the kind axis: commands blue, events yellow, read models green, screens neutral. At most 4 slices per diagram, else one diagram per slice group.

```mermaid
flowchart LR
  accTitle: Claim declaration event model
  accDescr: The policyholder declares a claim from the form, which records ClaimDeclared. The OpenClaims read model projects it into the claims list, from which the handler assigns the claim, which records ClaimAssigned.

  subgraph declareSlice["1 · Declare"]
    form["Claim form<br/>screen"]
    declareCmd["DeclareClaim<br/>command"]
    declaredEvt["ClaimDeclared<br/>event"]
    form -->|submits| declareCmd
    declareCmd -->|records| declaredEvt
  end
  subgraph listSlice["2 · List"]
    claimsView["OpenClaims<br/>read model"]
    list["Claims list<br/>screen"]
    claimsView -->|feeds| list
  end
  subgraph assignSlice["3 · Assign"]
    assignCmd["AssignClaim<br/>command"]
    assignedEvt["ClaimAssigned<br/>event"]
    assignCmd -->|records| assignedEvt
  end

  declaredEvt -->|projects to| claimsView
  list -->|submits| assignCmd

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef command fill:#0072B226,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef event fill:#B07D0026,stroke:#B07D00,stroke-width:1.5px,rx:6,ry:6
  classDef view fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  class declareCmd,assignCmd command
  class declaredEvt,assignedEvt event
  class claimsView view
  style declareSlice fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  style listSlice fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  style assignSlice fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
```

_Each dashed column is a slice, in time order; every node names its kind on its second line, and colour repeats it: blue commands, yellow events, green read models._

## EventStorming board

A finished EventStorming for a doc or a slide is a `chart.mjs` `eventstorming` spec (`chart.md`): sticky notes on one timeline, a person per actor, the hotspots and a legend. Keep this flowchart for a board the team edits by hand in the `.md`.

The same kinds without the screens, plus aggregates and policies, `hex` external systems and `risk` hotspots for the open questions. Aggregates and policies stay neutral: the palette keeps no colour for them, and their second line names the kind. Read left to right, from the command to what the event triggers.

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
flowchart LR
  accTitle: Quote request event storm
  accDescr: A partner's RequestQuote command is handled by the Quote aggregate and the billing engine, which record QuoteIssued; the quotes list shows it, and a policy notifies the partner, with an open question on expired prices.

  hotspot@{ shape: diam, label: "Expired price?<br/>hotspot" }
  requestCmd["RequestQuote<br/>command"]
  quoteAgg["Quote<br/>aggregate"]
  engine@{ shape: hex, label: "Billing engine<br/>external system" }
  issuedEvt["QuoteIssued<br/>event"]
  quotesView["Quotes list<br/>read model"]
  notifyPolicy["When issued, notify<br/>policy"]
  notifyCmd["NotifyPartner<br/>command"]

  requestCmd -->|invoked on| quoteAgg
  requestCmd -->|invoked on| engine
  quoteAgg -->|generates| issuedEvt
  engine -->|generates| issuedEvt
  issuedEvt -->|projects to| quotesView
  issuedEvt -->|triggers| notifyPolicy
  notifyPolicy -->|invokes| notifyCmd
  hotspot -.->|questions| quoteAgg

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef command fill:#0072B226,stroke:#0072B2,stroke-width:1.5px,rx:6,ry:6
  classDef event fill:#B07D0026,stroke:#B07D00,stroke-width:1.5px,rx:6,ry:6
  classDef view fill:#009E7326,stroke:#009E73,stroke-width:1.5px,rx:6,ry:6
  classDef risk fill:#D55E0026,stroke:#D55E00,stroke-width:1.5px
  class requestCmd,notifyCmd command
  class issuedEvt event
  class quotesView view
  class hotspot risk
```

_Every node names its kind on its second line; colour repeats it for commands (blue), events (yellow), read models (green) and the hotspot (vermillion), the open question on a dashed edge._

<details><summary><sub>Legend</sub></summary>

<img src="legend/risk.svg" alt="fails" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

## Strategic DDD: Core Domain Chart

Where the subdomains sit: differentiation against model complexity, one point per subdomain, the quadrant naming the investment it deserves.

```mermaid
quadrantChart
  accTitle: Core Domain Chart of the insurance platform
  accDescr: Billing and underwriting differentiate the business and carry complex models, so they are the core; identity and notifications are generic.
  title Core Domain Chart
  x-axis Simple model --> Complex model
  y-axis Low differentiation --> High differentiation
  quadrant-1 Core · invest
  quadrant-2 Core · keep simple
  quadrant-3 Generic · buy
  quadrant-4 Supporting · keep lean
  Billing: [0.85, 0.88]
  Underwriting: [0.7, 0.75]
  Partner onboarding: [0.3, 0.62]
  Billing: [0.62, 0.3]
  Identity: [0.2, 0.12]
  Notifications: [0.12, 0.22]
```

_The top right is the core, worth the best people; the bottom left is generic, worth buying._

## Strategic DDD: context map

One `subgraph` per subdomain, one node per bounded context with its team on the second line, and the relationship pattern on every edge (open host service, customer-supplier, conformist, anticorruption layer). The core contexts are in `focus`; a bought, generic system is a `hex`. An edge that would skip a column bends more than twice: state that relation on the downstream node instead (`Billing · team 3<br/>conforms to Identity`).

```mermaid
---
config:
  elk:
    nodePlacementStrategy: NETWORK_SIMPLEX
---
flowchart LR
  accTitle: Context map of the insurance platform
  accDescr: The billing and policy contexts form the core domain owned by teams 1 and 2; billing supports them and identity is a generic, bought service, reached through an anticorruption layer.

  subgraph core["Core domain · strategic investment"]
    billing["Billing<br/>bounded context · team 1"]
    policy["Policy<br/>bounded context · team 2"]
  end
  subgraph supporting["Supporting domain"]
    billing["Billing · team 3<br/>conforms to Identity"]
  end
  subgraph generic["Generic domain · bought"]
    identity@{ shape: hex, label: "Identity<br/>SaaS" }
  end

  billing -->|"publishes prices to<br/>open host service"| policy
  policy -->|"sends premiums to<br/>customer–supplier"| billing
  policy -.->|"authenticates through<br/>anticorruption layer"| identity

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  class billing,policy focus
  style core fill:#0072B20D,stroke:#0072B2,stroke-width:1px,stroke-dasharray:4 4
  style supporting fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  style generic fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
```

_Dashed boxes are subdomains; the edge labels name the integration pattern, dashed when the context conforms or translates._

<details><summary><sub>Legend</sub></summary>

<img src="legend/focus.svg" alt="the point of the picture" height="20"> <img src="legend/arrow-async.svg" alt="async or conditional" height="20">

</details>

Mermaid draws no legend: the key goes under the diagram as a table. Every encoding and pattern the map uses gets a row, and only those: a key that lists patterns the map does not use sends the reader looking for them.

| On the map                 | Meaning                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------ |
| Arrow                      | Upstream → downstream: the downstream context depends on the upstream model          |
| Dashed arrow               | The downstream conforms to the upstream model, or translates it at its border        |
| Open host service          | The upstream exposes one documented protocol for all its consumers                   |
| Customer–supplier          | The downstream team's needs weigh in the upstream team's planning                    |
| Anticorruption layer       | The downstream translates the upstream model at its border, so it never leaks inside |
| Conforms to                | The downstream takes the upstream model as it is, with no translation                |
| Blue node, blue dashed box | A core context, in the core domain                                                   |
| Hexagon                    | A generic system we buy, not one we build                                            |

The other patterns, when a map uses them: partnership (two teams succeed or fail together), shared kernel (a small model both contexts own), separate ways (no integration at all).
