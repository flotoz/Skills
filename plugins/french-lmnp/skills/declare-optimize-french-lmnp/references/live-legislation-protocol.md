# Law Check and Rules Files (France, LMNP / LMP)

## Contents

- What each rules file holds
- Check an open year
- Read a figure on a source
- Update the files when the law changes
- No web access

## What each rules file holds

| File                      | Keyed by    | Content                                                                                              |
| ------------------------- | ----------- | ---------------------------------------------------------------------------------------------------- |
| `rules/<year>.json`       | Income year | Ceilings, allowances, social rates, thresholds, depreciation, unfurnished                            |
| `rules/sales.json`        | Sale date   | Gain rates, flat amounts, ownership allowances, surtax, reintegration                                |
| `rules/forms/<year>.json` | Income year | Boxes of the returns, read on the official forms of that year; `null` when not published or not read |
| `rules/pending/*.json`    | Act         | Changes voted but not in force, with the earliest year they could apply to                           |

`status` is `verified` (read on the source on its `checkedOn` date) or
`to_verify` (no document dated for that year was read). `settled: true` means the
official brochure for that income year came out after the acts of the next year:
the rules no longer move, short of a correction.

## Check an open year

Four texts decide the rules for income of year `N`:

| Text              | Usually published | Why it matters for income `N`                        |
| ----------------- | ----------------- | ---------------------------------------------------- |
| LF and LFSS `N`   | End of year `N-1` | Set most rules in force during `N`                   |
| LF and LFSS `N+1` | End of year `N`   | Can change income tax or social levies on income `N` |

1. Give each text one status: `in_force` (published), `adopted_not_promulgated`,
   `bill` or `not_tabled`. Look also for a supplementary act and for a housing or
   tax law published since.
2. Prove an act in force with its _Journal officiel_ date and a page of
   `legifrance.gouv.fr`. When Légifrance refuses the connection, the file of the
   act on `senat.fr` or `assemblee-nationale.fr` is accepted if it shows the law
   number: pass it as `lawNumber`.
3. Read the **entry into force** of each article on furnished rental. The
   article decides the year, not the title of the act. No date given: say that
   the start is uncertain. Check that the _Conseil constitutionnel_ did not strike
   the article down.
4. An act that has a `rules/pending` file is now published: compare the two.
   Same content → `matchesPendingFile: true` with `appliesFromIncomeYear` read in
   the act. Different → `false`, then update the files as below. The script gives
   no projection until then.
5. Run `rules.mjs checklist`: it prints the `acts` and `rechecked` blocks to fill.
   Read each figure again at its `url`. Write the value found and `readFrom`: `page`, `pdf`, or `search_extract` when only a
   search result could be read (the script lowers the confidence for it).

The proof is valid for 7 days. Repeat it before the user files a return.

## Read a figure on a source

- Order of authority: law, then BOFiP, then the DGFiP brochure of the year,
  `impots.gouv.fr`, `service-public.gouv.fr`, `urssaf.fr`. A BOFiP page older than
  the last change of its article is outdated on that point.
- Two official pages disagree → follow this order, quote both and tell the user.
- Open the page. A search extract often mixes two years or quotes an amendment
  that was never adopted. A blog is a lead, never a source.
- Check the year on the page: income year, filing year and sale date differ.
- Sites that often block agents: Légifrance, `economie.gouv.fr`, `urssaf.fr`. Try
  once, then use another official page; do not repeat the request.

Status of an act: `senat.fr/dossier-legislatif/pjlf<year>.html` and
`plfss<year>.html` show the vote, the referral and, once published, the law number
and date. `conseil-constitutionnel.fr/decisions/affaires-en-instances` lists the
acts still under review. The adopted texts of the Assemblée are PDF files without
the extension: use a PDF reader.

Entry points: `BOI-BAREME-000044` (micro-BIC ceilings), `BOI-BIC-CHAMP-40`
(furnished rental, LMP), `BOI-BIC-CHG-20-30-10` (small equipment),
`BOI-BIC-AMT-20-40-10` (CGI art. 39 C), `BOI-RFPI-PVI` and `BOI-RFPI-TPVIE`
(private gains, surtax), Service-Public `F32744` (furnished rental), `F2329`
(social levies), `F10864` (property gains).

## Update the files when the law changes

The installed files can be out of date. For one conversation, the values passed
in `rechecked` are enough: they replace the file. To keep a change, and only when
the user agrees, copy the `rules` folder next to their documents, edit the copy
and pass `--rules-dir <copy>`: an update of the skill overwrites the bundled one.

1. New year: copy the last file, then read **every** value again for the new year.
   A value not read on a source stays `to_verify`.
2. Changed value: update `value`, `source` and `checkedOn` together.
3. Sale rule: close the current period (`to`) and add one from the effective date.
4. Act published as adopted: move its changes into the year files and delete the
   `pending` file.
5. Set `settled: true` once the acts of the next year are in force and the
   brochure of the year is out.
6. New forms (spring of `N+1`): read each box on the official PDF of that income
   year and fill `rules/forms/<year>.json`. Never copy last year's boxes. When an
   official file was taken down, keep its `url` and add `archivedCopy`, the
   web.archive.org copy of that same address.
7. Run `rules.mjs check`, then `rules.mjs compare --from <N-1> --to <N>`, and
   review each difference. Suggest reporting the change to the skill's author.

## No web access

- Settled year: work from the file and give its check dates.
- Open year: run with `confidenceInputs.webVerified: false`. Give the figures as
  values read on the file's date and not confirmed today, and list the pages to
  open.
- Year without a file: give no figure. List the official pages and offer to go on
  once the user has pasted the text of the rules.
