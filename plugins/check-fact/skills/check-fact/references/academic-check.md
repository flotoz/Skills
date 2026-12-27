# Academic Check

Use it when the claim cites a study, or when only a study could settle it.

## 1. Identify the paper

- Get the DOI from the paper's page. With only "a Harvard study", search for the
  title, authors and year. If no paper turns up, say the study was not found; do
  not pick a similar one.
- Run `scripts/check-doi.mjs` and compare the title, authors and year with the
  citation. **A valid DOI that leads to another paper is a wrong citation**, a
  frequent sign of an invented reference. The claim itself may still be true:
  judge the two separately.

| Script status     | Meaning                                        | Do                                                                                              |
| ----------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `RETRACTED`       | Withdrawn by the publisher or authors          | Exclude it as support; open the notice for the reason                                           |
| `CONCERN`         | The journal published an expression of concern | Keep it only as weak evidence and say so                                                        |
| `CORRECTED`       | A correction exists                            | Open the correction: does it touch the figure used?                                             |
| `NO NOTICE FOUND` | Neither index lists one                        | Say "no retraction found", never "reliable"                                                     |
| `NOT FOUND`       | Unknown to both indexes                        | Check `https://doi.org/<doi>`: other agencies register DOIs too. If it fails, the DOI is wrong  |
| `CHECK FAILED`    | Network or service error                       | Say the check was incomplete; if a `Notice:` line is printed, report it and apply its row above |

Without Node.js or shell access, open `https://api.crossref.org/works/<doi>`
and read `title` and `updated-by`, or read the publisher's page for a
retraction banner.

## 2. Weigh it

From strongest to weakest: systematic review or meta-analysis, randomized
trial, cohort or case-control study, cross-sectional survey, case series,
animal or laboratory study, preprint, expert opinion. One study rarely settles
a question; look for a review that includes it.

Citation counts, journal prestige and press coverage measure attention, not
truth.

## 3. Check that the paper says it

- **Cause or association?** An observational study that finds a link does not
  show that A causes B: it takes no side on a claim of cause. A large one that
  finds no link denies it.
- **Who?** Mice, cells, 20 students or one country do not mean "people".
- **Relative or absolute?** "Doubles the risk" can mean from 1 to 2 in 10,000.
- **Who paid, who gains?** Report a conflict of interest; it is not a
  refutation.
- **Abstract or full text?** Read the results. If only the abstract is open, say
  so and apply the cap on the score.
