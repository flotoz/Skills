# PR Template & Share Messages

## Contents

- PR description skeleton
- Score fold examples
- Commit hooks fold
- Share messages (Show / Ask)

## PR description skeleton

`Why`, `Review focus` and `Next steps` are `<details open>` (omit optional
sections when empty). The four score folds are closed, with their score in the
heading. Leave a blank line after `</summary>` and before `</details>`.

```markdown
> <strategy badge: 🚢 Ship | 👀 Show | 🤙 Ask>

<details open><summary><h3>🎯 Why</h3></summary>

<!-- What triggered this PR and what problem it solves. -->

</details>

<!-- The 📦 Impact, 🛡️ Safety, 🔍 Confidence and 🧾 Debt folds (see below). -->

<details open><summary><h3>🧐 Review focus</h3></summary>

<!-- Optional. What to pay attention to, open questions, known trade-offs. -->

</details>

<details open><summary><h3>⏭️ Next steps</h3></summary>

<!-- Optional. Follow-up work or pending decisions. -->

</details>

### 🔽 Details

<details><summary><b>🧭 Approach</b> — <the chosen solution in a few words></summary>

<!-- Why this solution and not another — what the diff does not explain. -->

</details>

<!-- 🪝 Commit hooks fold (always present, see below). -->

<!-- 📏 Score legend fold (always last, copied verbatim from score-legend.md). -->
```

## Score fold examples

Never put the four scores in a single summary table: each gets its own closed
fold so the colour and value are visible at a glance.

```markdown
<details><summary><h3>📦 Impact — 🟡 5/10</h3></summary>

- **Why 5/10**:
  - 5: production lines modified in one module (`quotes`)
- **To raise the score**: none, structural: the rule lives in `quotes`
- **Files**: 3 changed (2 added, 1 modified), +225 / −4 lines
- **Scope**: quote validation
- **Callers**: 1 file calls the changed code (`src/routes/quotes.ts`)

</details>

<details><summary><h3>🛡️ Safety — 🟡 7/10</h3></summary>

- **Why 7/10**:
  - −2: existing behaviour changes at deploy without a flag
  - −1: 225 production lines added or modified (beyond 200)
- **To raise the score**:
  - guard the new rule behind a feature flag off by default (+2)
- **Security**: none (no entry point, auth, secret, personal data or dependency changes)
- **At deploy**: applies immediately to all callers

</details>

<details><summary><h3>🔍 Confidence — 🟢 10/10</h3></summary>

- **Why 10/10**:
  - every changed path has a test in the diff
- **Tests**: +6 tests in `src/validators/quote.test.ts`; all passing

</details>
```

## Commit hooks fold

Always present under `### 🔽 Details`, after `Approach`. Record only hook
summaries printed in the current session (e.g. from `lefthook`, `husky` or
`pre-commit`). Bold the slowest step of each commit. For any commit whose output
was not captured in this session, write `<sha> — not captured` (never guess).

```markdown
<details><summary><b>🪝 Commit hooks</b> — <total or "not captured"> · <n> steps green</summary>

**`<sha>` <commit subject>** — <commit total>

| Hook   | Step   | Duration      | Timeout           |
| ------ | ------ | ------------- | ----------------- |
| <hook> | <step> | <duration>    | <timeout \| none> |
| <hook> | <step> | **<slowest>** | <timeout \| none> |

</details>
```

## Share messages (Show / Ask)

Link first, then `Context`, optional `Why`, and `Review` (for `Ask` only). Keep
each line to one sentence so it is scannable on mobile.

`Show`:

```text
[SHOW] 👀 *type(scope): short description*
🔗 <PR URL>

Context: <current situation or problem — 1 sentence>
Why: <what this changes and why it matters now — 1 sentence, omit if obvious>
```

`Ask`:

```text
[ASK] 🤙 *type(scope): short description*
🔗 <PR URL>

Context: <current situation or problem — 1 sentence>
Why: <what this changes and why it matters now — 1 sentence, omit if obvious>
Review: <what to look at + open question or trade-off — 1 sentence>
```
