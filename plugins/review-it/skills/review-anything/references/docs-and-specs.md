# Documentation, Specs and ADR Review Rubric

Use this rubric when reviewing specifications, RFCs, ADRs, READMEs, articles,
runbooks, or agent skills (`SKILL.md`).

## 1. High-signal review angles

1. **Internal contradictions**: conflicting numbers, timelines, expiry rules,
   or requirements between sections. Always cite both conflicting `file:line`
   locations.
2. **Un-testable or vague criteria**: goals like "must be fast", "clean",
   "secure", or "scalable" without measurable thresholds, bounds, or
   verification steps. Propose a concrete measurable replacement.
3. **Factual and reference integrity**: broken relative links, commands that
   do not match the repository's actual scripts, or outdated/unverified rates,
   versions, or limits.
4. **Missing failure modes & boundaries**: undefined error behaviour, missing
   rollback/recovery path, unclear ownership, or unstated scope exclusions.
5. **Signal-to-noise ratio**: redundant prose that repeats code or another
   document verbatim, creating drift risk.
6. **Coherence & readability**: terminology drift (same concept named two
   ways), buried conclusion, unexpanded acronyms for the stated audience, or
   missing structure that forces a cold reader to hunt for the decision.

## 2. False positives — DO NOT flag

- Purely stylistic phrasing preferences when meaning is already unambiguous.
- Minor typos unless they break a command, identifier, URL, or meaning.
- Missing sections that are irrelevant to the document's stated audience.
