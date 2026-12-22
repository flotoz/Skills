# Code and Pull Request Review Rubric

Use this rubric when reviewing source files, uncommitted diffs, commits,
branches, or GitHub Pull Requests.

## 1. Triage & gather context before judging

- **Early-exit triage (Anthropic `/code-review` pattern)**: before running deep
  lenses on a PR, verify it is still open, non-trivial (not lockfile-only or
  generated output), and has new commits since any prior review. Skip drafts
  unless the user explicitly asked to review a draft.
- **Resolve exact review scope (Codex `/review` pattern)**:
  - PR by number/URL: fetch metadata, linked issue/acceptance criteria, prior
    review comments, and diff with `gh pr view` and `gh pr diff` (if `gh` is
    unavailable or unauthenticated, stop and ask — never invent contents).
  - Local work: inspect `git status` and `git diff` (staged + unstaged),
    branch vs default branch (`git diff main...HEAD`), or a specific commit.
  - Pre-execution plan/artifact (Antigravity pattern): review the proposed plan
    against repo contracts before code is written.
- **Scoped contracts**: read root `AGENTS.md` (and `CLAUDE.md` if present) plus
  any nested `AGENTS.md` in directories containing touched files. Ignore rules
  belonging to untouched packages.
- **History & prior feedback**: check recent `git log -n 5` / `git blame` on
  heavily modified lines and existing PR comments to catch regressions against
  earlier fixes or ignored reviewer requests.

## 2. High-signal review angles

Evaluate the introduced or modified code across focused lenses (run in parallel
subagents by angle or by file/module on large diffs when supported):

1. **Correctness & logic (`P0`/`P1`)**: syntax/type errors, broken invariants,
   off-by-one or null/undefined traps, wrong return values, race conditions,
   or unmet acceptance criteria from a linked issue.
2. **Silent failures (`P0`/`P1`)**: empty or overly broad `catch` blocks,
   swallowed errors, fallbacks that mask real failures (e.g. returning `true`
   or default data on parse/auth error), missing status checks.
3. **Security & `AGENTS.md` compliance (`P0`/`P1`)**: auth bypass, injection,
   secret logging or credential leaks, path traversal, unprotected side effects,
   and clear violations of a scoped `AGENTS.md` / `CLAUDE.md` rule (quote the
   exact rule and its file).
4. **Stale comments, TODOs & prior PR feedback (`P1`/`P2`)**: comments or
   docstrings that directly contradict the new code behavior, forgotten
   debug/TODO traps, or unresolved blocking feedback from earlier PR reviews.
5. **High-risk test gaps (`P1`)**: missing tests only where the change
   introduces non-trivial branching, security boundaries, or regression risk.
6. **Coherence & readability (`P2`)**: severe comprehension bottlenecks (deeply
   nested control flow, misleading names), mismatches with surrounding codebase
   patterns, or unnecessary abstraction (YAGNI). Never flag linter-handled style.

## 3. False positives — DO NOT flag

Drop every candidate finding that matches any of these:

- Pre-existing issues in untouched code outside the diff or target file.
- Formatting, naming, semicolons, `var` vs `const`, or style nitpicks that a
  linter or formatter handles.
- Subjective refactors or "nice-to-have" micro-optimizations without measured
  impact.
- Speculative edge cases that cannot occur given the real callers or types.
- Rules silenced intentionally in code with an explicit rationale comment.
