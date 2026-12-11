# Modelling notation templates

For a reader who asks for a named notation: a UML class or use case diagram, a Merise conceptual model (MCD) or processing model (MCT), an Event Modeling blueprint. Mermaid draws all of them natively or through a `flowchart`, so they stay in the `.md`. Copy the closest template, then replace its content with what the code says. `render.sh` on this file must stay green.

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

An Event Storming board uses the same kinds without the screens, plus `hex` external systems and `risk` hotspots for the open questions.
