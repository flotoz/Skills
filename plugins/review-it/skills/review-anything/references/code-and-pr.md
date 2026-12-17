# Code and Pull Request Review Rubric

Use this rubric when reviewing source files, uncommitted diffs, commits,
branches, or GitHub Pull Requests.

## 1. Gather context before judging

- For a PR by number or URL, fetch metadata and diff with `gh pr view` and
  `gh pr diff` (if `gh` is unavailable or unauthenticated, stop and ask the
  user to authenticate `gh` or paste the diff — never invent contents).
- For local work without an explicit target, inspect `git status` and
  `git diff` (staged + unstaged, or against the default branch).
- Locate scoped instruction files: root `AGENTS.md` (and `CLAUDE.md` if
  present) plus any nested `AGENTS.md` in directories containing touched files.
  Ignore rules that belong to untouched packages.
- Check recent **git history** on heavily modified lines (`git log -n 5` /
  `git blame`) and prior PR comments when available to catch regressions
  against earlier fixes or stale TODOs/comments.

## 2. High-signal review angles

Evaluate the introduced or modified code across four focused lenses (run in
parallel subagents when the client supports them):

1. **Correctness & logic**: syntax/type errors, broken invariants, off-by-one
   or null/undefined traps, wrong return values, race conditions.
2. **Silent failures**: empty or overly broad `catch` blocks, swallowed errors,
   fallbacks that mask real failures (e.g. returning `true` or default data on
   parse/auth error), missing status checks.
3. **Security & `AGENTS.md` compliance**: auth bypass, injection, secret
   logging or credential leaks, path traversal, unprotected side effects, and
   clear violations of a scoped `AGENTS.md` / `CLAUDE.md` rule (quote the exact
   rule and its file).
4. **High-risk test gaps**: missing tests only where the change introduces
   non-trivial branching, security boundaries, or regression risk.
5. **Coherence & readability**: severe comprehension bottlenecks (deeply nested
   control flow, misleading names, comments explaining _what_ instead of _why_),
   mismatches with surrounding codebase patterns/conventions, or unnecessary
   abstraction (YAGNI). Keep this pragmatic — never flag linter-handled style.

## 3. False positives — DO NOT flag

Drop every candidate finding that matches any of these:

- Pre-existing issues in untouched code outside the diff or target file.
- Formatting, naming, semicolons, `var` vs `const`, or style nitpicks that a
  linter or formatter handles.
- Subjective refactors or "nice-to-have" micro-optimizations without measured
  impact.
- Speculative edge cases that cannot occur given the real callers or types.
- Rules silenced intentionally in code with an explicit rationale comment.
