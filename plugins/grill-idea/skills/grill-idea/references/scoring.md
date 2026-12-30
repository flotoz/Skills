# Scoring and Verdict

The agent collects facts; the script turns them into marks. Never write a mark by
hand, and never adjust one after seeing the total: correct a fact, with its evidence,
and run it again.

## Contents

- Run it
- The ten criteria and their facts
- What the research supports, and what it does not
- Gates
- Verdict
- Comparing versions
- Comparing ideas

## Run it

```bash
node <skill-folder>/scripts/business-case.mjs input.json --json > case.json
node <skill-folder>/scripts/score-idea.mjs --example > facts.json   # fill it
node <skill-folder>/scripts/score-idea.mjs facts.json --case case.json
```

- `null` means unknown. It counts at its worst in the score and at its best in the
  range, so "31, up to 78" says how much is still to be learned.
- `evidence` is a short text with the source or the calculation. **Facts without
  evidence are treated as unknown**: an opinion earns nothing.
- `sector`: `hard-tech`, `consumer`, `software` or `service`.
- The scripts also read the UTF-16 files that `>` creates in Windows PowerShell.
- `founderMoney`: what the founder can lose. With `--case`, unit economics, budget
  coverage and the money and means gates are computed. They count as known only if the
  case has an `evidence` text without `[A]`.

**Without Node.js**, say the score could not be computed. Give the facts and the gates, no
mark, range or total, here and in the study. The verdict is then provisional: "Pivot" if a
gate fails, otherwise "Test first"; add that the script could still turn it into a Stop.

## The ten criteria and their facts

| Criterion       | Weight | What decides the mark                                                                                       |
| --------------- | -----: | ----------------------------------------------------------------------------------------------------------- |
| Demand evidence |      4 | Strangers who paid, left a deposit, came back; at least a close precedent that sold                         |
| Problem         |      3 | Times a year, money already spent on it compared with the price, distinct people complaining                |
| Differentiation |      3 | Advantages buyers ask for and no rival has, share of the job a free substitute does, months needed to copy  |
| Unit economics  |      2 | Profit per customer and cash recovered, in `low` and `base`                                                 |
| Market size     |      2 | Share of the reachable market needed for the founder's goal: under 0.5% is 10, over 50% is 1                |
| Feasibility     |      2 | Prototype stage, core function already sold at this cost, money compared with the cash needed               |
| Readiness       |      1 | Habit, budget, technology, permission, trigger; no more than 4 without both a habit and a budget            |
| Room to compete |      1 | Number of direct competitors, paid substitute, leader's share and rating, giant entering, failed attempts   |
| Interest        |      1 | 24 months or more of a public series: rising, stable, falling, or a fading spike                            |
| Reach, founder  |      1 | Target people the founder can contact, a channel tested at an acceptable cost, share of the skills in place |

How to count, so that two people find the same thing:

- **Strangers asked**: shown a real price and able to pay. Under 10, demand is
  _untested_ (unknown), not _refused_. Above, fewer than 5 buyers per 1,000 asked is
  weak (4), until 100 have paid.
- **Precedent paid**: strangers bought something doing the same job in the same way,
  even if it later stopped or sells on another platform (say which). A novelty bought once is a precedent for a one-off, not
  for a subscription.
- **Proven advantages**: each needs buyers asking for it (reviews, forums,
  interviews) **and** the check that no competitor offers it. Searched and found none is 0;
  not searched is `null`. A brand counts under
  `monthsToCopy`, only if the target already knows it.
- **Money already spent** (`spentPerYear`): what a typical target pays in a year for
  the closest substitutes, those who spend nothing included.
- **Complaints**: distinct people hurt by the problem, or saying that current solutions
  leave it unsolved. Complaints about a rival's price or billing do not count.
- **Free substitute** (`freeSubstituteCovers`): list the 3 to 6 situations where the
  product is used, and count those a free solution already handles well enough.
- **Direct competitors**: count sellers, not models: what this buyer would put next to
  the product before choosing, on sale in the launch area. List them. Neither narrow the
  job until nobody is left, nor widen it to the whole category. Stop counting at 60.
- **Leader's share**: a proxy is allowed if the evidence says so; otherwise `null`.
  With no direct competitor, leave the leader's facts at `null`: they are ignored.
- **Technology and permission**: true only for the product as described.
- **Trigger**: a dated change of the last two years that helps this product. A threat
  to it is not a trigger.
- **Assumptions**: write `[A]` in the evidence when a fact rests on one (often the goal
  or the reachable share). The mark stays, but it no longer counts as known.

Unit economics and the money gate only say that a customer earns more than they cost and
that the cash comes back. **A tiny profit passes**: compare the cash at the end of the
horizon with the founder's goal, and say it when it is not worth their time.

The exact points and limits are in `CRITERIA`, at the top of `score-idea.mjs`: open it to
explain a mark to the user.

**Interest series**: monthly values, oldest first. Google Trends export (relative
index), or page views of the closest Wikipedia article, without a key:
`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/<Article>/monthly/<YYYYMMDD00>/<YYYYMMDD00>`.
For Wikipedia, give the whole site as `baseline`, since its traffic moves too:
`https://wikimedia.org/api/rest_v1/metrics/pageviews/aggregate/en.wikipedia/all-access/user/monthly/<start>/<end>`.
Name the term used, and use the same kind of term and
source for every version you compare. A rise can come from a scandal: read the news of the peak
before calling it demand.

## What the research supports, and what it does not

Abstracts or papers read on 2026-12-30. They justify the choice of criteria. **The
weights and thresholds are a reasoned judgement, not a fitted model**: say so
in the study.

- Product advantage, market potential and meeting customer needs are among the
  strongest predictors in a meta-analysis of 24 predictors of new product performance
  ([Henard and Szymanski, 2001](https://doi.org/10.1509/jmkr.38.3.362.18861)). Hence
  the weight on demand, problem and differentiation.
- Counting good and bad cues separately predicted 86% of outcomes for early-stage
  ventures assessed by experts
  ([Åstebro and Elhedhli, 2006](https://doi.org/10.1287/mnsc.1050.0468)). Hence simple
  rules, and serious flaws that a good average cannot hide.
- **Having no competitor is not a 10.** In one study of 36 product categories, 47% of
  market pioneers failed and their mean market share was 10%
  ([Golder and Tellis, 1993](https://doi.org/10.1177/002224379303000203)). Among 180
  young ventures, growth first rose then fell with the number of serious competitors
  ([Whittaker, Fath and Fiedler, 2020](https://econpapers.repec.org/RePEc:sae:ausman:v:45:y:2020:i:2:p:343-358)).
  Hence the best mark for a few paid, disliked competitors.
- Experts reading summaries could tell good ventures from bad in hardware, energy, life
  sciences and medical devices, **not** in consumer products, consumer web and mobile
  or enterprise software
  ([Scott, Shu and Lubynsky, 2020](https://doi.org/10.1287/mnsc.2018.3244)). Hence
  confidence never above medium outside `hard-tech`: there, only a test with
  buyers settles it.
- Hype: no solid proof found that search interest predicts a new venture's success.
  It weighs 1, and a spike counts against the idea.

## Gates

The agent sets four, with evidence; the script computes the other two.

| Gate       | Fails when                                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Legal      | The product as described is forbidden in the launch area, now or by the planned launch date                                            |
| Harm       | A foreseeable failure seriously hurts a user and no credible safeguard exists at this budget                                           |
| Feasible   | The core promise cannot be built today at the target price                                                                             |
| Dependence | One company can stop the product tomorrow and there is no alternative                                                                  |
| Money      | Computed: even in `high`, a customer earns nothing or the cash is not recovered in the horizon. Unknown when only `high` works         |
| Means      | Computed: the founder has under a third of the cash needed in `low` or `base`, whichever is higher. Set `pass` only for a named source |

## Verdict

Printed by the script, in this order:

1. **Stop**: under 50 even if every unknown turns out well; or demand, problem and
   differentiation are all known to be weak (3 or less).
2. **Pivot**: a gate fails, or two of those three are known to be weak.
3. **Go**: 75 or more, strangers paid or left deposits, every gate passed, and at least
   half of the weight on known facts, demand included: `[A]` facts cannot carry a Go. Then sell to the first ten by hand before building more.
4. **Test first**: 50 or more, or able to reach 75. Build nothing yet; test what
   "Learn first" names.
5. **Pivot** otherwise.

If you disagree with the verdict, keep it, and write your view and its reason next to
it. When it prints "Borderline", say which fact would tip it.

A **Pivot** names two or three concrete versions, each with who, what, the problem it
avoids and the cheapest test. Recommend one. If every version researched is also a
Pivot, say that none is worth building today; do not prefer the least researched one
because its unknowns print "Test first".

## Comparing versions

One facts file per version, same evidence for what does not change, `null` for what
was not researched. Show score and range for each. A version whose range is wide is
not better, only less known. When scores are within 5 points, they do not decide:
prefer the version whose first test risks the least money, and say so.

## Comparing ideas

For 2 to 5 ideas from the same person; with more, ask which five matter most.

1. Restate each in one line. Ask at most 3 questions, only on what they share: goal,
   money to lose, time, skills, contacts. Recommend an answer to each, then wait, unless
   the user skips questions.
2. Give each idea the **same** short search: the law or rule that could block it, the
   closest three competitors with a price, the free substitute, one sign that people pay.
   Unequal research produces an unfair ranking.
3. Fill one facts file per idea with the same `founderMoney`, then run:

   ```bash
   node <skill-folder>/scripts/score-idea.mjs a.json b.json c.json
   ```

   Without business cases, money and means stay unknown for all. Add one `--case` per
   idea, in the same order, only if you computed them all.

   Without a case, set `budgetCoverage` when a sourced cost shows that the founder's
   money is far too little or enough; otherwise `null` for every idea.

4. Reply with the table (labels translated, figures unchanged), then for each idea its
   worst finding with a link, and the one to test first with its cheapest test. When the
   script says the order is not settled, which is usual after a short search, choose
   among those ideas by the cheapest, fastest test and say so. An idea with a wide range
   is less known, not better. If you recommend a variant of an idea, score it too.
5. Offer the full study of the chosen idea. Do not write it unasked.
