---
name: create-pr
description: >-
  Manual only. Opens a structured GitHub Pull Request with a Ship/Show/Ask
  strategy badge, Conventional Commits title, and four diff-based predicted
  scores (Impact, Safety, Confidence, Debt). Use when explicitly asked to open
  a PR, create a pull request, or push for review (/create-pr, ouvrir une PR,
  créer une pull request).
version: "0.2.0"
author: Florian METOZ
license: MIT
effort: low
disable-model-invocation: true
user-invocable: true
---

# Create PR

Open every pull request the same way so a reviewer knows in five seconds how
much attention it needs, why it exists, what could break, and what was verified.
The four scores are a **predicted risk from the diff before review**, never a
review verdict.

Answer in the user's language; write the PR title and body in the repository's
language (English by default).

## Hard rules

- **Manual only.** Never push, open a PR, or merge without an explicit user
  request. Show the drafted title, strategy, labels and body first if any input
  is uncertain.
- **No silent auto-merge.** Never merge an `Ask` PR. For `Ship` or `Show`,
  merge only when the user explicitly asks to merge and branch protection /
  checks allow it — never pass `--admin` or bypass checks.
- **AI workflows always Ask.** A PR opened on behalf of an autonomous coding or
  workflow skill is always `Ask`, regardless of diff size.
- **Never from the default branch.** Stop if checked out on `main` (or the
  repository's default branch) or if `gh` is missing / unauthenticated.
- **Only existing labels.** Check `gh label list` before passing `--label`;
  skip any label that does not exist in the repository instead of guessing.
- **Never invent metrics or hook durations.** Every score line cites the diff
  or tool output. Missing commit hook output is recorded as `not captured`.
- **No raw personal data or secrets** in the PR body or share message.

## Process

Copy this checklist and tick it (`<skill-dir>` is the folder containing this
`SKILL.md`):

```text
- [ ] 1. Check prerequisites, branch and strategy
- [ ] 2. Inspect the diff and compute the four scores
- [ ] 3. Draft the PR body (applying any repo overlay)
- [ ] 4. Create the PR via gh --body-file
- [ ] 5. Apply post-create action (Ask / Show / Ship)
```

### 1. Check prerequisites, branch and strategy

1. Verify `git` and `gh auth status`. If missing or unauthenticated, stop and
   print the exact setup command (`gh auth login`).
2. Confirm the current branch is not the default branch (`main` / `master`).
   Determine the base ref (default `origin/<default-branch>`). If on the default
   branch, stop and ask the user to create a feature branch first.
3. Read [references/ship-show-ask.md](references/ship-show-ask.md) if the
   strategy is not yet decided. Apply the strategy the user named; if none was
   stated, recommend one and ask. If triggered by an automated workflow skill,
   force `Ask` and explain why.
4. Check whether the repository's `AGENTS.md` or a local PR template requires
   extra sections (e.g. article preview screenshots). Preserve the strategy
   badge on line 1 and append or follow the repository's extra section.
5. Push the branch if it has unpushed commits or no upstream:
   `git push -u origin HEAD`.

### 2. Inspect the diff and compute the four scores

Read `git diff --name-status <base>...HEAD`, `git diff --shortstat <base>...HEAD`,
and `git diff <base>...HEAD`, plus `git grep` for callers of modified public
symbols. Classify every changed file and score all four axes out of 10
(**higher is better**, `🟢` 8–10, `🟡` 5–7, `🔴` 0–4) using
[references/score-legend.md](references/score-legend.md):

- **📦 Impact** — widest existing code modified or deleted; files, scope,
  callers.
- **🛡️ Safety** — security surface, data/schema, public signatures, deploy
  behaviour, diff size; security and at-deploy facts.
- **🔍 Confidence** — test coverage of changed paths, checked consumers,
  unsearchable usages; tests added/run and their exact result.
- **🧾 Debt** — run the zero-dependency script (Python 3.10+ stdlib only):

  ```bash
  python3 <skill-dir>/scripts/debt_score.py <base> \
    [--accidental <module|projects|teams>[+irreversible] "<file:line>: <reason>"]
  ```

  Paste the fold it prints as is. If Python is unavailable, compute Debt
  manually from [references/score-legend.md](references/score-legend.md) and
  state `(computed manually: python3 not available)`.

Every score below 8 (`🟢`) adds **To raise the score** right after `**Why N/10**`:
one actionable bullet with its point gain (e.g. `add a test (+3)`), or
`none, structural: <reason>`.

### 3. Draft the PR body

Follow the exact structure, badge lines, score fold formatting and `Commit hooks`
fold in [references/pr-template.md](references/pr-template.md).

- **Title**: Conventional Commits (`type(scope): description`, e.g.
  `feat(quotes): add quote validation rule`).
- **Labels**: inspect `gh label list` and apply matching nature labels only when
  they exist (`feat` → `enhancement`, `fix` → `bug`, `docs` → `documentation`,
  `build` → `tool`), plus the strategy label (`ship`, `show`, or `ask`) if it
  exists.
- **Details**: always end `### 🔽 Details` with `Approach`, `Commit hooks`
  (from hook output captured in this session, or `<sha> — not captured`), and
  the verbatim `Score legend` fold from
  [references/score-legend.md](references/score-legend.md).
- Leave a blank line after `</summary>` and before `</details>` so GitHub
  renders Markdown inside every fold.

Write the body to a temporary file (e.g. via a quoted heredoc or file tool) and
pass `--body-file <file>` — never inline a huge body in double quotes or use a
bare `cat > file` that waits on stdin.

### 4. Create the PR

```bash
gh pr create \
  --title "type(scope): description" \
  --body-file <file> \
  --base <default-branch> \
  --assignee @me
```

Append `--label <name>` for each verified label, and `--reviewer <user-or-team>`
only when the user named a resolvable reviewer (never guess a team slug). Add
any extra environment variable or flag the repository's `AGENTS.md` documents.

### 5. Apply post-create action

- **Ask**: do not merge. Wait for manual review. Output the `[ASK]` share
  message from [references/pr-template.md](references/pr-template.md).
- **Show**: if the user explicitly asked to merge and checks / repo rules allow,
  run `gh pr merge <number> --squash --delete-branch` (or the repository's
  preferred merge method); otherwise leave open and ask before merging. Output
  the `[SHOW]` share message (link first, Context, optional Why — no Review
  line).
- **Ship**: same explicit merge gate as `Show`. No share message needed.

## Report

Return the PR URL, strategy, title, labels applied, the four scores, whether the
PR was merged (or left open awaiting review/confirmation), and the share message
for `Show` / `Ask`.
