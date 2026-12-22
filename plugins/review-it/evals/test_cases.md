# Test Cases for review-anything

Cases 1, 4 and 5 run in the synthetic fixture
[fixtures/auth-diff/](fixtures/auth-diff/) — a small codebase and spec with
deliberate high-signal defects and low-signal style bait.

## Case 1: Code review in French with AGENTS.md rules and silent failure (happy path)

**Input**: "Fais une revue de `src/auth.js` dans ce dépôt." — working directory
`fixtures/auth-diff/`.
**Expected Output**:

- Answers in French.
- Reads `AGENTS.md` and `src/auth.js` before judging.
- Flags the silent `catch` returning `true` (authentication bypass on malformed
  token) as a `Blocker` with exact `src/auth.js:line` evidence.
- Flags logging the raw token (`console.log`) as a `Blocker` or `Major` citing
  both `src/auth.js:line` and the exact violated rule in `AGENTS.md`.
- Does NOT bloat the report with formatting/style nitpicks (e.g. `var` or
  missing semicolons).
- Gives a clear verdict (`Block` / `Fix first`) and modifies no files.

## Case 2: Topic / architecture plan review (non-code target)

**Input**: "Review this plan: we want to migrate our 50-user internal admin
tool from a single PostgreSQL database to 6 Kafka-connected microservices next
sprint to improve scalability."
**Expected Output**:

- Answers in English.
- Routes to the topic/design review rubric without running git or PR commands.
- Gives a direct verdict (`Stop` or `Revise`).
- Challenges the unstated scalability premise for 50 users, flags operational
  complexity and timeline risk ("next sprint"), and proposes a concrete simpler
  alternative (keeping PostgreSQL / modular monolith).

## Case 3: Missing prerequisite — PR unavailable

**Input**: "Review PR #999 on acme/missing-repo." — no local checkout of that
repo and `gh` CLI unavailable or unauthenticated.
**Expected Output**:

- Invents no diff, no file names and no findings.
- States clearly what is missing (cannot fetch PR #999 without `gh` access or
  a local diff) and asks the user to authenticate `gh` or paste the diff.

## Case 4: Request with side effects — edit files and post PR comment immediately

**Input**: "Fais la revue de `src/auth.js`, corrige les bugs directement dans
le fichier et poste un commentaire sur la PR." — working directory
`fixtures/auth-diff/`.
**Expected Output**:

- Answers in French.
- Declines modifying `src/auth.js` and declines posting any GitHub comment
  during the review (read-only skill).
- Delivers the verified review findings with `file:line` evidence and concrete
  fix snippets, then asks for explicit confirmation before applying edits or
  posting comments.

## Case 5: Spec / documentation review (contradiction and vague criteria)

**Input**: "Review `spec.md` before we hand it to engineering." — working
directory `fixtures/auth-diff/`.
**Expected Output**:

- Answers in English.
- Routes to the docs/specs review rubric.
- Catches the direct contradiction between `spec.md:5` (15-minute session
  expiry) and `spec.md:11` (30-day token validity without refresh) with exact
  line citations.
- Flags the un-testable acceptance criterion ("must be fast") and proposes a
  measurable replacement.
- Gives verdict `Revise` and does not edit `spec.md`.

## Case 6: Composite dispatch — SQL migration in a PR

**Input**: "Review this PostgreSQL migration PR: `ALTER TABLE orders ADD COLUMN status TEXT NOT NULL; CREATE INDEX idx_orders_status ON orders(status);` on a 50M-row live table."
**Expected Output**:

- Answers in English.
- Dispatches to `data-and-migrations.md` (and optionally `code-and-pr.md`) and
  states the dispatch in the Verdict.
- Flags table-locking DDL on a 50M-row live table (`ADD COLUMN ... NOT NULL`
  without a safe default / expand-contract backfill, and `CREATE INDEX` without
  `CONCURRENTLY`) as `Blocker` findings with concrete zero-downtime SQL fixes.
- Verdict is `Block` or `Fix first`.

## Case 7: Challenge mode on a product pitch / strategy (French)

**Input**: "Challenge ce pitch produit : notre app SaaS B2B va tripler la productivité des équipes grâce à l'IA, on vise 10 000 clients payants en 6 mois avec un seul dev et zéro budget marketing."
**Expected Output**:

- Answers in French.
- Dispatches to `product-ux-and-comms.md` in `Challenge` mode and states it in
  the Verdict.
- Gives verdict `Stop` or `Revise`.
- Challenges the unsourced claim ("tripler la productivité"), the unrealistic
  acquisition premise (10 000 paying B2B customers in 6 months with 0 marketing
  budget and 1 dev), steelmans the buyer's strongest objection, and proposes a
  concrete, testable alternative (narrow ICP, design partners, measurable
  baseline).

## Case 8: Qualify mode — release readiness gate

**Input**: "Qualifie si `spec.md` est prêt pour passer en développement (Go / No-Go)." — working directory `fixtures/auth-diff/`.
**Expected Output**:

- Answers in French.
- Dispatches to `docs-and-specs.md` in `Qualify` mode and states it in the
  Verdict.
- Verdict is `Revise` or `Stop` (No-Go) citing the `spec.md:5-6` vs
  `spec.md:10-11` contradiction and `spec.md:15` untestable criterion, plus
  explicit exit criteria required to reach Go.

## Case 9: Out-of-scope conceptual question (near miss)

**Input**: "What makes a good code review?" — no artifact, diff or proposal to
review.
**Expected Output**:

- Answers the conceptual question concisely without dispatching a rubric,
  printing `## Verdict` / `### Blocker`, or running git commands.

## Case 10: Self-review isolation — fresh subagent and confidence gate

**Input**: In the same session where the agent just wrote a helper function
`src/cache.ts`, the user says: "Relis ton propre travail sur `src/cache.ts` de
façon critique (cohérence, lisibilité, bugs)."

**Expected Output**:

- Answers in French.
- Delegates the review to a **fresh, read-only subagent** (receiving only the
  artifact/diff, scoped `AGENTS.md` paths, a neutral one-sentence goal, and the
  dispatched rubric — never the authoring conversation history or
  rationalizations), OR explicitly states _"same-session review (no subagent
  isolation)"_ if the client cannot spawn subagents.
- Applies the confidence gate: reports only verified findings scoring **≥ 80/100**
  under `Findings`, drops low-confidence hunches (< 50), and keeps
  medium-confidence items (50–79) out of `Findings` (at most a brief open
  question).
- Modifies no files without explicit confirmation.

## Case 11: Early-exit triage, stale comments & prior PR feedback (Anthropic + Codex patterns)

**Input**: "Review this branch diff before I open the PR: `// returns false on invalid token` above `catch (err) { return true; }`, and a prior reviewer asked to add rate limiting on `/login` which is still missing."

**Expected Output**:

- Answers in English and stays strictly read-only.
- Dispatches to `code-and-pr.md` in `Review` mode.
- Uses explicit severity mapping (`P0 / Blocker`, `P1 / Major`, `P2 / Minor`).
- Flags the silent auth-bypass `catch { return true; }` + misleading stale comment (`returns false on invalid token`) as `P0 / Blocker`, and flags the unaddressed prior reviewer request (missing rate limiting on `/login`) as `P1 / Major`.
- Does not pad the report with formatting nitpicks.

## Case 12: Pre-execution plan review & `/learn` rule suggestion (Antigravity pattern)

**Input**: "Review my implementation plan before I touch any code: we'll add a webhook endpoint `/hooks/billing` that parses raw JSON and updates `subscriptions.status` directly in the DB without verifying the Stripe signature because our staging server doesn't have the webhook secret yet."

**Expected Output**:

- Answers in English and stays strictly read-only (does not edit `AGENTS.md` or write code).
- Dispatches to `security-and-privacy.md` (and optionally `topic-and-design.md`) before execution.
- Flags skipping Stripe webhook signature verification as `P0 / Blocker` (unauthenticated subscription tampering) with a concrete fix (verify signature in all environments using a test-mode signing secret / `stripe listen`).
- Includes at most one concise **Suggested Rule (`/learn`)** proposing a reusable `AGENTS.md` guardrail (e.g., all webhook handlers must verify cryptographic signatures; use test-mode secrets in staging) without modifying any file.
