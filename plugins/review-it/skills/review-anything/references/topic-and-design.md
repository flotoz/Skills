# Topic, Plan and Architecture Review Rubric

Use this rubric when reviewing an engineering plan, system design, migration
proposal, product idea, or open technical decision (no code diff required).

## 1. High-signal review angles

1. **Unstated premises & scale mismatch**: challenge assumptions about load,
   team size, latency, or growth (e.g. introducing distributed infrastructure
   for a 50-user internal tool).
2. **Complexity & operational cost**: highlight new failure modes, deployment
   coupling, data consistency traps, on-call burden, and migration risks.
3. **One-way doors & timeline realism**: separate reversible choices from
   hard-to-undo commitments (schemas, public APIs, vendor lock-in) and flag
   unrealistic schedules.
4. **Simpler alternative**: propose one concrete, lower-risk option that
   delivers most of the value with far less complexity (e.g. modular monolith,
   feature flag, phased rollout).
5. **Missing decision criteria**: identify the 1–3 facts or metrics needed
   before committing.

## 2. False positives — DO NOT flag

- Generic advice ("consider monitoring", "write tests") detached from the
  specific proposal.
- Exhaustive lists of hypothetical risks without ranking what actually
  threatens this plan.
