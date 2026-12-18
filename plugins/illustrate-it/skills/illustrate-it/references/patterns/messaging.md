# Messaging pattern templates

Copy the closest template, then replace its content with what the code says. `render.sh` on this file must stay green.

Each pattern answers one question, so each picks its own diagram: the order of the calls for a saga or an outbox, the shape of the fan-out for publish/subscribe. Name the real broker, topic and table, never a generic `Queue` or `DB`. The point of the pattern sits in the blue `rect` or the blue nodes.

## Saga: what undoes what when a step fails

An orchestrated saga as a `sequenceDiagram`: the forward steps, then one `alt` whose `else` runs the compensations in reverse order. Compensations read as verbs that undo (`cancel`, `refund`, `release`), on the `rect` the claim is about.

```mermaid
sequenceDiagram
  accTitle: Policy subscription saga with compensations
  accDescr: The orchestrator issues the policy, takes the first payment, then registers the contract with the insurer. When the insurer refuses, it refunds the payment and cancels the policy, in the reverse order of the steps.
  autonumber

  participant saga as Subscription saga
  box rgba(139, 148, 158, 0.08) Acme
    participant policy as Policy service
    participant payment as Payment service
  end
  participant insurer as Insurer API

  saga->>+policy: issue policy
  policy-->>-saga: policy issued
  saga->>+payment: take first payment
  payment-->>-saga: payment taken
  saga->>+insurer: register contract
  alt insurer accepts
    insurer-->>saga: contract registered
  else insurer refuses
    insurer-->>-saga: ✗ refused
    rect rgba(0, 114, 178, 0.12)
      saga->>payment: refund payment
      saga->>policy: cancel policy
    end
  end
```

_Compensations run in the reverse order of the steps, and only for the steps that succeeded. A choreographed saga has no orchestrator: draw it as a Pub/Sub flowchart where each service reacts to the previous event._

## Transactional outbox: why no event is lost

A `sequenceDiagram`: the business row and the outbox row in one transaction (`critical`), then a relay that publishes and marks the row sent. The `rect` holds the single transaction, the point of the pattern.

```mermaid
sequenceDiagram
  accTitle: Transactional outbox for QuoteCreated
  accDescr: BillingAPI writes the quote and the QuoteCreated outbox row in one database transaction. A relay reads unsent rows, publishes them to Service Bus and marks them sent, so an event leaves if and only if the quote was saved.
  autonumber

  actor partner as Partner
  box rgba(139, 148, 158, 0.08) Azure · Billing
    participant api as BillingAPI
    participant db as Quotes database
    participant relay as Outbox relay
    participant bus as Service Bus
  end

  partner->>+api: POST /quotes
  rect rgba(0, 114, 178, 0.12)
    critical one transaction
      api->>db: insert quote
      api->>db: insert outbox row QuoteCreated
    end
  end
  api-->>-partner: 201 quote
  loop every few seconds
    relay->>db: read unsent outbox rows
    relay-)bus: publish QuoteCreated
    relay->>db: mark row sent
  end
```

_The relay delivers at least once: a crash between publish and mark sends the event again, so every consumer must be idempotent._

## Publish/subscribe: who reacts to an event

A `flowchart LR`: one publisher, the topic as a queue shape (`das`), one subscription per consumer on the edge label. The publisher does not know its consumers, so no edge goes back.

```mermaid
flowchart LR
  accTitle: QuoteCreated fan-out on Service Bus
  accDescr: BillingAPI publishes QuoteCreated once to a Service Bus topic. Three subscriptions each deliver a copy, to FileExport, to the partner webhooks and to the AML screening, which consume it independently.

  billingApi["BillingAPI<br/>publisher"]
  topic@{ shape: das, label: "Service Bus topic<br/>quote-events" }
  fileExport["FileExport"]
  webhooks["Partner webhooks"]
  aml["AML screening"]

  billingApi -.->|"publishes QuoteCreated"| topic
  topic -.->|"sub: export"| fileExport
  topic -.->|"sub: webhooks"| webhooks
  topic -.->|"sub: aml"| aml

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  class topic focus
  linkStyle default stroke-width:1.5px
```

_Each subscription gets its own copy and its own retries: a slow consumer never delays the others. A queue with competing consumers is the opposite: one copy, one consumer wins; draw it with a single `queue` edge fanning to instances of the same service._

## Event map: who publishes and who consumes each event

For a reader who asks which service emits an event and who depends on it. Up to 6 events: a `flowchart LR` in three columns, producers, events, consumers, so every arrow goes left to right. Past 6 events the arrows cross: write the matrix below instead.

```mermaid
flowchart LR
  accTitle: Quote events, their producers and their consumers
  accDescr: BillingAPI publishes QuoteCreated and QuotePriced, AcmeApi publishes PolicyIssued. FileExport consumes all three; the AML screening consumes QuoteCreated and PolicyIssued; the partner webhooks consume only PolicyIssued.

  subgraph producers["Producers"]
    direction TB
    billingApi["BillingAPI"]
    acmeApi["AcmeApi"]
  end
  subgraph events["Events · Service Bus"]
    direction TB
    quoteCreated@{ shape: das, label: "QuoteCreated" }
    quotePriced@{ shape: das, label: "QuotePriced" }
    policyIssued@{ shape: das, label: "PolicyIssued" }
  end
  subgraph consumers["Consumers"]
    direction TB
    fileExport["FileExport"]
    aml["AML screening"]
    webhooks["Partner webhooks"]
  end

  billingApi --> quoteCreated
  billingApi --> quotePriced
  acmeApi --> policyIssued
  quoteCreated --> fileExport
  quoteCreated --> aml
  quotePriced --> fileExport
  policyIssued --> fileExport
  policyIssued --> aml
  policyIssued --> webhooks

  classDef default fill:#8B949E1A,stroke:#8B949E,stroke-width:1.5px,rx:6,ry:6
  classDef focus fill:#0072B233,stroke:#0072B2,stroke-width:2.5px,rx:6,ry:6
  class policyIssued focus
  style producers fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  style events fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  style consumers fill:#8B949E0D,stroke:#8B949E,stroke-width:1px,stroke-dasharray:4 4
  linkStyle default stroke-width:1.5px
  linkStyle 2,6,7,8 stroke:#0072B2,stroke-width:2.5px
```

_The blue event and its arrows are the one the document is about: who emits it, who breaks if its schema changes._

| On the map            | Meaning                                               |
| --------------------- | ----------------------------------------------------- |
| Arrow into an event   | The service publishes it                              |
| Arrow out of an event | The service consumes it, through its own subscription |
| Cylinder              | An event on the Service Bus topic                     |
| Blue event and arrows | The event the document is about                       |

Past 6 events, the same map as a table: one row per event, P for the producer (publishes), C for each consumer (subscribes); say so in the sentence above the table. It stays greppable and reads in both themes without a drawing.

| Event        | BillingAPI | AcmeApi | FileExport | AML screening | Partner webhooks |
| ------------ | :--------: | :-----: | :--------: | :-----------: | :--------------: |
| QuoteCreated |     P      |         |     C      |       C       |                  |
| QuotePriced  |     P      |         |     C      |               |                  |
| PolicyIssued |            |    P    |     C      |       C       |        C         |
