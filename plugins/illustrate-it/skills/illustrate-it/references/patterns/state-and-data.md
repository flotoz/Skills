# State and data templates

Copy the closest template, then replace its content with what the code says. `render.sh` on this file must stay green.

## State lifecycle

Composite states for phases, `note` for an invariant, `[*]` in and out, transitions named by their trigger. No `classDef default` here: the parser rejects it.

```mermaid
stateDiagram-v2
  accTitle: Policy lifecycle
  accDescr: A policy is drafted, then quoted, then bound once paid. A bound policy can only end by expiry or cancellation, never return to draft.
  direction LR

  [*] --> Draft
  Draft --> Quoted: price
  Quoted --> Draft: edit
  Quoted --> Bound: payment received
  state Bound {
    direction LR
    [*] --> Active
    Active --> Suspended: missed payment
    Suspended --> Active: payment received
  }
  Bound --> Expired: end date
  Bound --> Cancelled: cancel
  Expired --> [*]
  Cancelled --> [*]
  note right of Bound: No transition back to Draft

  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px
  class Bound focus
```

## Entity–relationship

Only the attributes the document discusses; `PK`, `FK`, `UK` keys; a verb on each relationship.

```mermaid
erDiagram
  accTitle: Quote data model
  accDescr: A partner owns many quotes. Each quote prices exactly one product and may become one policy.

  PARTNER ||--o{ QUOTE : requests
  PRODUCT ||--o{ QUOTE : "is priced by"
  QUOTE ||--o| POLICY : "becomes"

  PARTNER {
    uuid id PK
    string code UK
  }
  QUOTE {
    uuid id PK
    uuid partner_id FK
    uuid product_id FK
    decimal premium
    datetime created_at
  }
  POLICY {
    uuid id PK
    uuid quote_id FK
    date start_date
  }
  PRODUCT {
    uuid id PK
    string name
  }
```
