# Sequence template

Copy the closest template, then replace its content with what the code says. `render.sh` on this file must stay green.

Features: `autonumber` (prose cites steps), `box rgba(…) Label` for boundaries, `rect rgba(…)` for the step under discussion, `alt`/`else`, `opt`, `par`, `loop` and `critical` for branches, `-)` for async messages, `+`/`-` for activations.

`box` always takes an explicit translucent colour: in `box Azure · Billing` the word `Azure` is a CSS colour, and the box turns light cyan, unreadable on black.

```mermaid
sequenceDiagram
  accTitle: Quote creation with cache fallback
  accDescr: BillingAPI answers from Redis when the tariff is cached. On a miss it reads Cosmos DB and refills the cache before answering. The QuoteCreated event leaves asynchronously after the response.
  autonumber

  actor partner as Partner
  box rgba(139, 148, 158, 0.08) Azure · Billing
    participant api as BillingAPI
    participant redis as Redis
    participant cosmos as Cosmos DB
    participant bus as Service Bus
  end

  partner->>+api: POST /quotes
  api->>redis: GET tariff
  alt cache hit
    redis-->>api: tariff
  else cache miss
    rect rgba(0, 114, 178, 0.12)
      api->>cosmos: read tariff
      cosmos-->>api: tariff
      api->>redis: SET tariff (TTL 1 h)
    end
  end
  api-->>-partner: 201 quote
  api-)bus: QuoteCreated
```
