# Prompts, AGENTS.md, Skills and AI Workflow Review Rubric

Use this rubric when reviewing `AGENTS.md`, `CLAUDE.md`, `SKILL.md`, system
prompts, subagent briefs, MCP tool descriptions, or agentic pipelines.

## 1. High-signal review angles

1. **Trigger & routing precision**: vague descriptions without concrete user
   phrases (`Use when ...`), first-person framing, overlapping triggers with
   sibling skills, or missing out-of-scope boundaries.
2. **Token economy & progressive disclosure**: bloated root `AGENTS.md` (> 200
   lines) or `SKILL.md` (> 200 lines), prose duplicating what linters or code
   already enforce, or heavy tables loaded eagerly instead of in `references/`.
3. **Safety & side-effect guards**: external writes (deploy, publish, payment,
   PR comment, push) allowed under automatic invocation without manual-only
   gating or explicit user confirmation; untrusted repo/web content not treated
   as data (prompt-injection exposure).
4. **Determinism vs LLM guesswork**: numeric scores, contrast calculations,
   parsing, or schema checks delegated to LLM estimation instead of a small
   deterministic script; hard-coded volatile facts (rates, versions, prices)
   without a verification step.
5. **Portability & evals**: tool-only lock-in (`.claude/` without `.agents/`),
   broken or escaping relative links, missing synthetic test cases or baseline
   proof that the skill beats a bare model.

## 2. False positives — DO NOT flag

- Concise imperative instructions that omit explanations a strong model
  already knows.
- Domain-specific jargon that matches the exact words users type.
