# Report Template

Structure every full response in the user's language using this layout. For
narrow questions (e.g. a single compliance trap), keep the verdict, sourced
rule, challenge questions, and disclaimer — omit unused simulation blocks, and the
score when no simulation ran. For an answer made of several scenarios, give the
open points instead of the score.

## 1. Verdict & Confidence Score

State the bottom-line answer first: LMNP or LMP status, winning tax regime for
tax year `N` (and whether resale horizon changes the winner), and the most
urgent compliance risk if any.

Include a **Confidence Score (`XX / 100`)** with a 1–2 line justification of
every deduction (e.g. missing documents, assumed land share, pending finance
bill, or offline mode).

Next to the verdict, state the legal basis: `SETTLED_YEAR` (rules file, with its
check date), `ENACTED_LAW_CHECKED`, `PROVISIONAL` (name the act not in force) or
`UNVERIFIED`. When the script returns `ifPendingLawPasses`, give that result in
one separate line introduced by "if the act is promulgated as adopted".

## 2. Verified Tax Rules for Year `N`

For an open year, first list the status of the four acts:

| Act              | Status                                 | _Journal officiel_ date | Official Source & Check Date          |
| ---------------- | -------------------------------------- | ----------------------- | ------------------------------------- |
| LF `N` / `N+1`   | in force / adopted / bill / not tabled | `YYYY-MM-DD` or —       | `[source](url)`, checked `YYYY-MM-DD` |
| LFSS `N` / `N+1` | in force / adopted / bill / not tabled | `YYYY-MM-DD` or —       | `[source](url)`, checked `YYYY-MM-DD` |

Then the rules:

| Rule / Threshold                             | Verified Value (`N`) | Official Source & Check Date          |
| -------------------------------------------- | -------------------- | ------------------------------------- |
| Status threshold (LMNP/LMP)                  | …                    | `[source](url)`, checked `YYYY-MM-DD` |
| Micro-BIC ceiling & allowance (`<category>`) | …                    | `[source](url)`, checked `YYYY-MM-DD` |
| Social contributions (PS / SSI)              | …                    | `[source](url)`, checked `YYYY-MM-DD` |
| Amortization rules / statutory cap           | …                    | `[source](url)`, checked `YYYY-MM-DD` |
| Capital-gains amortization reintegration     | …                    | `[source](url)`, checked `YYYY-MM-DD` |

Mark any pending bill explicitly as _draft / not enacted_.

## 3. Simulation Comparison (when figures are provided)

Show the side-by-side table from `scripts/simulate_lmnp.mjs`:

| Metric                              | Micro-BIC | Régime Réel | Notes                 |
| ----------------------------------- | --------- | ----------- | --------------------- |
| Eligible                            | Yes / No  | Yes         | …                     |
| Taxable BIC base                    | … €       | … €         | CGI art. 39 C applied |
| Income tax (IR at TMI)              | … €       | … €         | …                     |
| Social levies (PS / SSI)            | … €       | … €         | …                     |
| **Total annual tax**                | **… €**   | **… €**     | …                     |
| CSG saving on next year's tax       | … €       | … €         | Deductible CSG        |
| Accountant                          | —         | … €         | …                     |
| **Gain of réel over micro**         | —         | **… €**     | `annualGain…`         |
| Deferred amortization / BIC deficit | —         | … €         | Carryforward rule     |

When a resale horizon is given, add a short **Resale / Capital Gains** block
showing the tax saved over the years, the extra accounting cost, the extra tax on
the sale and the net balance, with the years whose rules are only projected.

## 4. Legal & Declarative Obligations Checklist

Bullet only the items relevant to the user's situation:

- INPI Guichet Unique / SIRET
- CFE (`1447-C-SD` and exemptions)
- Date limit to enter or leave réel (`regimeChoice`) & forms (`2031`/`2033`, `2042 C PRO`)
- Lease & property rules (Décret `2015-981`, DPE, municipal registration /
  _taxe de séjour_ if tourist rental)

When the user prepares a return, add the output of `prepare_declaration.mjs` as a
table: form, box, declarant, plain-language meaning, amount. Then the attachments,
what is carried to next year, and every warning. Say that it is a draft to copy.

## 5. Challenges, Assumptions & Questions for You

List 2–5 concrete points where missing data, risky assumptions, or alternative
structures (location nue, SCI à l'IS, SARL de famille) could flip the verdict,
and ask the user to confirm them.

## 6. Disclaimer

One line in the user's language:

> _Analyse éducative et préparatoire basée sur les textes officiels consultés à la date indiquée ; ne constitue pas un conseil fiscal, juridique ou comptable réglementé. Validez toute option irrévocable et liasse fiscale avec un expert-comptable ou votre SIE._
