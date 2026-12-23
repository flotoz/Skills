# French Furnished Rental: Legal Obligations, Traps & Alternatives

## Contents

- Rental categories
- LMNP vs LMP qualification
- Choosing or leaving réel, and returns already filed
- Accounting, depreciation, TEOM and BOFiP 500 EUR HT rules (CGI art. 39 C)
- Previously owned property brought into LMNP (fair value vs deed price)
- Administrative, start-date and local obligations (SIRET, CFE, mairie, lease)
- High-level alternatives (Unfurnished, SCI à l'IS, SARL de famille)

## Rental categories

Tax ceilings, allowances, social rules, and local permits depend heavily on the
exact category. Always classify the property first:

- **Long-term furnished (_location meublée classique_)**: tenant's primary
  residence (1-year renewable lease), student lease (9 months), or _bail
  mobilité_ (1–10 months, non-renewable).
- **Classified tourist rental (_meublé de tourisme classé_)**: official
  1-to-5-star classification from an accredited body.
- **Unclassified tourist rental (_meublé de tourisme non classé_)**: short-term
  furnished stays (Airbnb/Booking) without official star classification — often
  subject to the strictest micro-BIC ceiling and allowance.
- **Guest rooms (_chambres d'hôtes_)**: rooms inside the host's residence with
  breakfast and reception.
- **Managed residences (_résidences de services_ — student, senior, EHPAD)**:
  commercial lease with an operator; check specific VAT (_TVA_) and
  capital-gains exceptions.

## LMNP vs LMP qualification

Under CGI art. 155 IV, the household is **LMP** (Professional) when **both**
conditions are met simultaneously (amounts in the rules file of year `N`):

1. Total annual furnished rental receipts of the **whole tax household** (TTC,
   charges included) exceed the statutory threshold. In the first year they are
   scaled to 365 days from the **purchase or completion date**, not from the
   lease: a letting that starts late can still be LMP.
2. These receipts exceed the household's other earned income (salaries
   and pensions, managers under CGI art. 62, other BIC, BNC, BA), taken **net**:
   after the 10 % on salaries and the other deductions or allowances
   ([BOI-BIC-CHAMP-40-10, § 160](https://bofip.impots.gouv.fr/bofip/3615-PGP.html/identifiant=BOI-BIC-CHAMP-40-10-20200205)).
   Never compare with a gross or declared salary. Capital and
   unfurnished rental income do not count. `BOI-BIC-CHAMP-40-10` does not name
   unemployment benefits (ARE): say so when they decide the status.

The test is made again **each year**: a projection can leave LMNP later.

If condition 1 is exceeded and the user has not provided other household earned
income, treat status as **unresolved** (`UNKNOWN_LMP_CHECK_OTHER_INCOME` in
`simulate_lmnp.mjs`) and ask before concluding.

**Consequences of LMP (or short-term tourist receipts exceeding URSSAF ceiling):**

- Mandatory affiliation to **URSSAF / SSI** social contributions (with minimum
  flat contributions even in deficit), instead of LMNP social levies (_PS_).
  Short-term tourist rentals above the threshold trigger URSSAF affiliation even
  when remaining LMNP for income tax. Only short-term receipts count for that
  threshold, never the long-term rent of the household
  ([F39451](https://entreprendre.service-public.gouv.fr/vosdroits/F39451)). Guest
  rooms have their own rule.
- Professional capital-gains regime (_plus-values professionnelles_, CGI art.
  151 septies — potential exemption after 5 years of LMP activity under receipt
  ceilings).
  151 septies thresholds for LMP: receipts under 90 000 EUR (full) or 126 000 EUR
  (partial), at least five years of activity
  ([BOI-BIC-CHAMP-40-20, § 410-420](https://bofip.impots.gouv.fr/bofip/3610-PGP.html/identifiant=BOI-BIC-CHAMP-40-20-20260819),
  read 2026-12-23). The status on the sale date decides. The simulator does
  not cover it; `prepare_declaration.mjs` gives the gain and its boxes, not the tax.
- LMP BIC deficits (excluding depreciation) offset general household income.
- **Depreciation never reduces the tax on a salary**, in LMNP or in LMP.

## Choosing or leaving réel, and returns already filed

Rule: [BOI-BIC-DECLA-10-30](https://bofip.impots.gouv.fr/bofip/1886-PGP.html/identifiant=BOI-BIC-DECLA-10-30-20220511)
and [F32919](https://entreprendre.service-public.gouv.fr/vosdroits/F32919), read
2026-12-23. The script prints it as `regimeChoice`.

| Situation                               | Date limit for income year `N`                                                   |
| --------------------------------------- | -------------------------------------------------------------------------------- |
| First year of activity                  | With the return for `N`, filed in `N+1`. The option runs until 31 December `N+1` |
| Already micro-BIC, wants réel           | Filing deadline of the return for `N-1`, in spring `N`                           |
| On réel by option, wants micro-BIC      | Same date limit; without a request the option renews each year                   |
| Réel was mandatory in `N-1`, not in `N` | With the return for `N`, filed in `N+1`                                          |

A past year cannot be re-chosen to pay less. A return filed under the wrong regime
(micro-BIC when réel was mandatory) has to be corrected: say so, and send the user
to an accountant or the SIE. Do not estimate penalties.

## Accounting, depreciation, TEOM and BOFiP 500 EUR HT rules (CGI art. 39 C)

- **Micro-BIC eligibility** follows the receipts of the **two previous years**
  (CGI art. 50-0): it is lost only when both exceed the ceiling. It applies by
  default in the creation year, unless the user opts for Réel. Exceeding the
  ceiling in year `N` alone does not end it, but warns that it will. Receipts of
  a partial year are scaled to 365 days. Each category
  has its own ceiling.
- **Home owned by several people**: an _indivision_ is excluded from micro-BIC, with
  a tolerance for spouses to have confirmed by the SIE
  ([details](prepare-the-return.md#before-running-the-script)). Ask who owns the
  home before validating micro-BIC (`ownership`).
- **Conflict between official pages (unclassified tourist rentals)**: Service-Public
  F39451 says that micro-BIC is no longer possible for them since 1 January 2026,
  whatever the receipts. BOFiP (`BOI-BIC-CHAMP-40-20`, § 55) keeps it up to the
  ceiling of the rules file. BOFiP prevails: quote both to every such owner
  under the ceiling.
- **Classified tourist rentals, 2023 and 2024 income**: in zones B2 and C, a higher
  allowance applies when the receipts of the previous year are low
  (`classifiedZoneAllowance`). Ask for the zone of the town.
- **Réel from 2020 to 2022**: without an approved management body (OGA) or an
  accountant holding the tax authority's authorisation, the profit is raised for
  income tax, not for social levies (`reelNonMemberFactor`). Members could also get
  a tax reduction for accounting costs up to 2024 income, not modeled.
- **Deductible CSG**: part of the social levies on LMNP profit is deducted from
  the income of the following year. The simulator counts it for both regimes.
- **Micro-BIC**: flat percentage allowance on gross receipts (tenant charges
  included). No deduction of actual expenses or depreciation.
- **Régime Réel Simplifié (`2033`) or Normal (`2050`)**:
  - **Gross receipts include tenant charges**: therefore, **100 % of property
    tax (_taxe foncière_, including _TEOM_ and state collection fees)** and
    **100 % of actual condo charges** (excluding non-consumed provisions once
    regularized) are **deductible in BIC Régime Réel** — never apply the
    unfurnished _revenus fonciers_ rule that strips out TEOM!
  - Other deductible charges: loan interest & borrower insurance, landlord
    insurance (PNO/GLI), management & tenant-placement fees, accounting/software
    fees, CFE, ongoing maintenance/repairs, and acquisition fees on a newly
    bought rental (either expensed in Year 1 or capitalized).
  - **`BOI-BIC-CHG-20-30-10` small-equipment trap**: the tolerance allowing
    immediate expense deduction up to the unit HT threshold (rules file) applies **only** to ongoing maintenance and unit
    renewals. **Initial furnishing** of a newly rented dwelling (or a complete
    furniture renewal) exceeding that threshold in aggregate **must be
    capitalized and depreciated** (typically over 5–10 years), even if each
    item stays under the threshold individually. The text names offices,
    restaurants and shops: its use for a dwelling is by analogy.
  - **Component depreciation (_amortissement par composants_)**: land share
    _(typically 10–25 % depending on city/location; verify comparables, never
    0 %)_ is never depreciable. No default is applied: use the deed, a valuation
    or local sales, or state an assumption; the simulator tests 5 points either way.
    See `rules/pending/` for a voted cap on the dwelling.
  - **CGI art. 39 C**: depreciation **cannot create or deepen a BIC deficit**.
    Whether, and for how long, the excess carries forward depends on the version
    of the article in force for year `N`: verify it. LMNP BIC deficits
    (from non-depreciation charges) offset only LMNP BIC profits for 10 years.
  - **Accounting compliance**: accrual accounting, depreciation schedule, FEC
    (_Fichier des Écritures Comptables_), teletransmission of `2031` + `2033`
    (prefer _Réel simplifié_ over _Réel normal_ `2050` when eligible) + `2042 C PRO`.

## Previously owned property brought into LMNP (fair value vs deed price)

When a property bought years earlier in the private estate (e.g. former primary
residence or unfurnished rental) is later transferred into LMNP Régime Réel, two
distinct bases apply — never conflate them:

1. **BIC depreciation base (CGI ann. III art. 38 quinquies)**: the property is
   inscribed on the balance sheet at its **fair market value (_valeur vénale_)
   on the date of affectation to LMNP** (`depreciationPropertyBase`), minus the
   non-depreciable land share. Past notary/acquisition fees from the original
   purchase **cannot** be expensed or amortized. Recommend **2 written agency
   or notary valuations** dated around start of activity.
2. **Resale private capital-gains base (CGI art. 150 VB & 150 VC)**: the notary
   computes capital gains from the **original deed purchase price**
   (`originalAcquisitionPrice`), increased by:
   - acquisition fees: actual deed fees or the statutory flat markup _(verify
     rate on `rules/sales.json`)_ if higher;
   - works: actual eligible works **less their own depreciation already
     deducted**, or the flat markup when owned for **more than 5 years**;
   - **minus** the building depreciation deducted under Régime Réel when
     reintegration applies on the sale date (CGI art. 150 VB III). Works are
     netted above, never twice; furniture is excluded.
   - **Surtax on high gains**: judged on the share of each spouse, partner or
     co-owner, not on the whole gain. Ask who owns what (`ownerShares`).
   - **Holding-period allowances** run from the **original purchase date** by whole
     12-month periods, not from the LMNP start date.

## Administrative, start-date and local obligations (SIRET, CFE, mairie, lease)

- **Start-of-activity date & INPI / CFE consistency**:
  - Activity starts when the equipped dwelling is genuinely placed on the
    furnished-rental market (agency mandate, listing, or first lease — for a
    formerly owner-occupied property, when personal occupation ceased and
    rental commercialization began), **not** during prior personal renovation.
  - **Never pick or alter a date to reduce CFE or income tax.** When the INPI
    RNE start date differs from the first tenant's move-in date, report both
    transparently to the SIE rather than silently choosing the cheaper one.
- **CFE has its own start test**: the activity starts once the owner has the
  dwelling for the activity **and** has received a first rent (or paid a salary).
  Both are needed; an INPI registration is not enough
  ([BOI-IF-CFE-20-50-10, § 10](https://bofip.impots.gouv.fr/bofip/1291-PGP.html/identifiant=BOI-IF-CFE-20-50-10-20211222),
  read 2026-12-23). So the CFE date can be later than the start used for the
  income tax. Ask for the date of the first rent. Receipts of a partial year are scaled to 12 months for the
  minimum-contribution bracket
  ([BOI-IF-CFE-20-20-40-10, § 170](https://bofip.impots.gouv.fr/bofip/9617-PGP.html/identifiant=BOI-IF-CFE-20-20-40-10-20261216)),
  so the date can change the next bill. The script does not compute that amount.
- **Dates to pass to the simulator**: `rentalStartDate` is the day the dwelling
  was really available as furnished. When INPI and lease differ and the user
  cannot say, run both and show the gap.
- **Letting that has just started, purchase date unknown**: run "owned for years"
  and "bought just before". The LMP proration can change the status.
- **Compare each deadline with today's date** and put the near ones first.
- **SIRET**: register on INPI Guichet Unique (`procedures.inpi.fr`) within 15
  days of activity start.
- **CFE (`1447-C-SD` / `1447-C-K`)**: taxed in the **municipality of the rented
  property** (CGI art. 1473). Exempt in creation year (file `1447-C-SD` before
  Dec 31); 50 % base reduction in first taxed year; check low-receipts
  exemption ceiling (rules file) against the receipts of **`N-2`**, or `N-1` when
  the activity began then, scaled to 12 months
  ([F23547](https://entreprendre.service-public.gouv.fr/vosdroits/F23547)). The
  creation-year exemption covers each new rental, even beside older ones. A room let inside the owner's own home can be
  exempt.
- **Furniture list (Décret n° 2015-981)** & **local/DPE compliance**: 11
  mandatory furniture items; municipal registration
  ([F2043](https://www.service-public.gouv.fr/particuliers/vosdroits/F2043), then
  the site of the town), _changement d'usage_ /
  compensation, syndicate notice, _taxe de séjour_, and DPE rent-ban calendar.

## High-level alternatives (Unfurnished, SCI à l'IS, SARL de famille)

- **Unfurnished (_location nue_)**: no building depreciation, but _déficit
  foncier_ from renovation works offsets general income up to the statutory cap.
  Loan interest is set against rent first and its excess only carries forward.
  Its social contribution rate can differ from the furnished one: verify both.
- **SCI à l'IS**: allows furnished rental in an SCI (habitual furnished rental
  taints an IR SCI with forced IS), but triggers professional capital gains on
  depreciated book value at resale and dividend taxation on cash extraction.
- **SARL de famille (IR)**: family-only corporate wrapper preserving IR/LMNP-like
  transparency and estate-planning flexibility.
