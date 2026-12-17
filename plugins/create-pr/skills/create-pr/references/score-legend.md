# Score Legend

The last fold of every `create-pr` description, under `### 🔽 Details`, after
`Commit hooks`: copy the fold below verbatim. It holds the thresholds and every
criterion the four scores use, nothing about the PR's own scores.

```markdown
<details><summary><b>📏 Score legend</b> — predicted from the diff before review, out of 10, the higher the better</summary>

| Score      | 🟢   | 🟡  | 🔴  |
| ---------- | ---- | --- | --- |
| Impact     | 8–10 | 5–7 | 0–4 |
| Safety     | 8–10 | 5–7 | 0–4 |
| Confidence | 8–10 | 5–7 | 0–4 |
| Debt       | 8–10 | 5–7 | 0–4 |

- **File kinds**, each changed file is exactly one, first match wins:
  - generated: lock files and files a hook rewrites (`package-lock.json`, `packages.lock.json`, `*.baseline`): never counted;
  - agent instructions: `AGENTS.md`, `CLAUDE.md`, `SKILL.md`, and files under `.agents/`, `.claude/` or `.github/` that steer an agent or pipeline: counted as production;
  - test: a file of a test project or folder, or a test fixture;
  - documentation: any other Markdown file, or a file under `docs/`;
  - configuration: application or tool settings (`appsettings*.json`, `*.yml`, `*.toml`, dependency manifests): counted as production of the project it configures;
  - production: every other file, scripts and prompt files included.
- **Impact**: the widest existing code whose lines are modified or deleted sets it:
  - 10 no existing production or test line: only new files (code or tests), or documentation;
  - 8 existing test lines only;
  - 6 production lines in one file · 5 in one project/module;
  - 3 several projects/modules, shared tooling, CI or shared configuration;
  - 1 a contract read outside the repository: public API, database schema, message, partner, shared infrastructure;
  - −1 more than 10 production files modified;
  - −1 more than 10 production files calling a public symbol whose signature or default behaviour the diff changes, −2 more than 50 (`git grep` of those symbols); docs and tests are not callers, additions have none, and do not stack on top of 3 or 1;
  - at least 0.
- **Safety**: 10 when the diff holds only documentation; otherwise 10, then:
  - −3 a security surface: entry point, authN/authZ, secret, permission/role, personal or partner data, new or upgraded dependency;
  - −3 production data, database schema, or a change that cannot be rolled back (irreversible migration, deleted resource);
  - −2 a public signature removed or modified (method, type, endpoint, message, config key);
  - −2 existing behaviour that changes at deploy without a flag (new uncalled code does not count);
  - −1 beyond 200 production lines added or modified, −2 beyond 1,000;
  - at least 0.
- **Confidence**: 10 when the diff holds only documentation; otherwise 10, then:
  - −3 production lines added or modified without a test added or modified in the diff;
  - −2 per consumer of the changed code (caller, reader of a changed contract) neither covered by a test nor read;
  - −2 usages that cannot be searched: reflection, config keys, runtime-built names;
  - −3 per consumer outside the repository not confirmed by its owner;
  - at least 0.
- **Debt**: computed by `scripts/debt_score.py` on added/removed lines (Markdown and generated files aside), plus accidental debt judged from the checklist below; 10, then:
  - essential complexity never counts;
  - **technical debt**, local and reversible, −3 at most in all:
    - −1 tracked: task tag or bypass naming its `docs/backlog/` item;
    - −1 test-scope: bypass in a test file;
    - −1 justified: bypass stating its reason on its line or the comment right above;
    - −1 mitigated: accidental debt paired with its counter-measure in the diff;
    - −2 untracked: task tag (`TODO`, `FIXME`, `XXX`, `HACK`) with no backlog item;
    - −2 bypass: analyser, coverage or hook bypass with no reason (`#pragma warning disable`, `SuppressMessage`, `ExcludeFromCodeCoverage`, `NOSONAR`, `NoWarn`, `#[allow(`, `noqa`, `eslint-disable`, `@ts-ignore`, `shellcheck disable`, etc.);
    - −2 skipped-test: disabled test (`[Ignore]`, `Skip =`, `@pytest.mark.skip`, `#[ignore]`, `.skip(`, `xit(`);
  - **accidental debt**, spreading beyond the change, by reach: −3 one module (cap 7), −4 several projects (cap 5), −6 other teams or external contract (cap 4); −1 more when irreversible;
  - +1 per marker removed, only when no accidental debt is added;
  - between 0 and 10.

</details>
```
