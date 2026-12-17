# Ship / Show / Ask

Integration strategy introduced by Rouan Wilsenach
([martinfowler.com/articles/ship-show-ask.html](https://martinfowler.com/articles/ship-show-ask.html))
to complement Trunk-Based Development.

Every change reaches the default branch through a short-lived branch and a pull
request. Ship / Show / Ask decides **how much attention the change needs**, not
whether it goes through a PR.

## Modes

| Mode | Attention needed                               | Badge line                                                         |
| ---- | ---------------------------------------------- | ------------------------------------------------------------------ |
| Ship | Routine, low-risk; no review needed            | `> 🚢 **Ship** — no review needed; merge once ready`               |
| Show | Confident, non-trivial; async feedback welcome | `> 👀 **Show** — feedback welcome after merging; merge once ready` |
| Ask  | Uncertain, broad impact, or AI-generated       | `> 🤙 **Ask** — waiting for a manual review before merging`        |

### When to pick each mode

- **Ship**: routine, small, well-understood changes covered by automated tests
  (typos, formatting, minor documentation fixes, trivial refactors).
- **Show**: confident changes that touch code others care about, introduce a
  reusable pattern, or merit visibility without blocking delivery.
- **Ask**: unsure about design or approach, broad impact across modules or
  teams, unfamiliar domain, security/data/schema risk, or **any PR opened on
  behalf of an automated AI workflow**.

## Safety gate in this skill

In a public agent skill, **neither `Ship` nor `Show` merges silently**. The
agent opens the PR with the chosen badge and label, and runs `gh pr merge` only
when the user explicitly confirms merging and the repository's branch protection
and CI checks permit it.
