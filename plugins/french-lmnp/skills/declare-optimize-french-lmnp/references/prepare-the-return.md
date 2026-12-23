# Prepare the Return (LMNP and LMP)

How to go from the user's figures to forms, boxes and amounts, with
`scripts/prepare_declaration.mjs`. Official pages read on 2026-12-23. The skill
prepares a draft: the user or their accountant copies, checks and files it.

## Contents

- [Before running the script](#before-running-the-script)
- [Which forms](#which-forms)
- [Box numbers change with the year](#box-numbers-change-with-the-year)
- [LMNP: result, stock and deficits](#lmnp-result-stock-and-deficits)
- [Social contributions](#social-contributions)
- [LMP](#lmp)
- [What stays outside](#what-stays-outside)

## Before running the script

1. Status of the year (LMNP or LMP) and regime from `simulate_lmnp.mjs`. The
   status is judged each year: never carry over last year's. Household furnished
   receipts under the LMP threshold settle it as LMNP without a simulation.
2. **Who owns the home.** An _indivision_ is taxed under réel, whatever its
   receipts. A tolerance exists for spouses, written for a business run in the
   name of the only registered one; it does not name furnished letting, so the
   SIE has to confirm. Never split the rents into two micro-BIC lines.
   ([BOI-BIC-DECLA-10-10-20](https://bofip.impots.gouv.fr/bofip/1799-PGP.html/identifiant=BOI-BIC-DECLA-10-10-20-20260819),
   § 80; [DGFiP FAQ of March 2026](https://www.impots.gouv.fr/sites/default/files/media/1_metier/5_international/actualite/faq-lmnp-03_2026.pdf))
3. Réel: depreciation of the year from the asset register, the stock of deferred
   depreciation and the deficits by year from last year's return. Ask for that
   return; do not rebuild these figures from memory.
4. Keep the accountant and other costs of the activity apart from those of the
   property (`activityCharges`): they do not count in the limit of CGI art. 39 C,
   so they can make a deficit
   ([BOI-BIC-AMT-20-40-10-20](https://bofip.impots.gouv.fr/bofip/4527-PGP.html/identifiant=BOI-BIC-AMT-20-40-10-20-20170301), § 60 and 70).

## Which forms

| Case                 | Forms                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Micro-BIC            | `2042 C PRO` only: gross receipts, the tax office applies the allowance                                                                     |
| Réel                 | `2031-SD` + `2031 bis-SD` + `2033-B` to `2033-E` in the business area, then `2042 C PRO`                                                    |
| Deferred stock       | Follow-up statement per property ([BOI-FORM-000038](https://bofip.impots.gouv.fr/bofip/4547-PGP.html/identifiant=BOI-FORM-000038-20130826)) |
| LMNP sale            | Return and tax handled by the notary; the net gain is also reported in `3VZ` (`2042 C`)                                                     |
| Social contributions | Social section of the `2042`, on top of the boxes above                                                                                     |

`2033-F` and `2033-G` are for companies. The balance sheet `2033-A` can be left
out by a sole owner under the limits of
[BOI-BIC-DECLA-30-20-10](https://bofip.impots.gouv.fr/bofip/2833-PGP.html/identifiant=BOI-BIC-DECLA-30-20-10-20260819)
(§ 100 to 140). The business return is due on the second working day after 1 May,
plus 15 days online; the script gives the date when it is published.

## Box numbers change with the year

`rules/forms/<year>.json` holds the boxes read on the official forms of that
income year (`node rules.mjs forms --year 2025`). `5NK` was the profit without
an approved body up to 2022, and is a micro-BIC box for unclassified tourist
rentals for 2025. So:

- a box always comes from the file of the income year, never from another one;
- `null` means not published or not read: give the amount and its meaning, say
  that the number is missing, and link the official form when it exists;
- no boxes for the open year before its forms come out in spring.

## LMNP: result, stock and deficits

- `5NA` is the profit **before** past deficits. These go in `5GA` to `5GJ`, one box
  per year, and the tax office uses them. Subtracting them from `5NA` as well
  counts them twice. Line 360 of `2033-B` is not for LMNP deficits either.
- Deferred depreciation is different: it lowers the result on the business return
  (line 350), so its use is decided before `5NA`. By default the script keeps it
  when past deficits already bring the income to zero, because deficits expire
  after ten years and the stock does not. A `deferredDepreciationUsed` input
  overrides it. Say which choice was made.
- Depreciation above the limit is added back on line 318 and joins the stock.
- One set of deficit boxes per household; one `5NA`, `5OA` or `5PA` per declarant.

## Social contributions

For an LMNP who owes URSSAF contributions (tourist rental above the threshold,
guest rooms above theirs), the amounts go in the "sécurité sociale" boxes, and:

- the box `DSYA`/`DSYB` must be ticked, otherwise nothing reaches URSSAF;
- under réel, the gross social income goes in `DSDE`/`DSDF` (or `DSDG`/`DSDH` when
  negative): before the owner's own contributions, without the 26 % allowance,
  which URSSAF applies ([2041-DRI notice](https://www.impots.gouv.fr/sites/default/files/formulaires/2042/2026/2042_5532.pdf), § 5.1 and 6.1).

These codes were read for 2025 income only.

## LMP

- Profit in `5KC`, deficit in `5KF`: the deficit reduces the general income
  without limit. Past LMNP deficits cannot be used while LMP
  ([BOI-BIC-CHAMP-40-20](https://bofip.impots.gouv.fr/bofip/3610-PGP.html/identifiant=BOI-BIC-CHAMP-40-20-20260819), § 250 and 350).
- Micro: one box for professional furnished lettings, described with a 50 %
  allowance. When the allowance of the category differs, the script says so: the
  SIE has to name the box.
- A sale follows the professional rules: short term up to the depreciation
  deducted, long term above it, all short term when held for less than two years
  ([BOI-BIC-PVMV-20-10](https://bofip.impots.gouv.fr/bofip/5769-PGP.html/identifiant=BOI-BIC-PVMV-20-10-20221102)).
  The exemption of CGI art. 151 septies needs five years as LMP, added up, and
  average receipts before VAT under the limits in `rules/sales.json`.
- An exempt short-term gain stays in the gross social income.
- The status that counts is the one of the year of the sale. When it is not known
  yet, last year's can be used, then corrected (§ 470).

## What stays outside

Say so instead of estimating: tax and contributions on an LMP sale, LMP
contribution amounts, other reliefs on professional gains, the asset register
(`2033-C`), VAT, and lettings through a company.
