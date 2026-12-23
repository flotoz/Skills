# French Furnished Rental: Legal Obligations, Traps & Alternatives

## Contents

- Rental categories
- LMNP vs LMP qualification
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
conditions are met simultaneously (verify exact amounts and BOFiP nuances for
tax year `N`):

1. Total annual furnished rental receipts of the tax household (TTC, charges
   included; annualized _prorata temporis_ in creation year) exceed the
   statutory threshold _(verify for year N; historically 23 000 €)_.
2. These receipts exceed the household's other earned income (_revenus
   d'activité_ : salaries, pensions, unemployment benefits / ARE treated as
   replacement income, other BIC/BNC/BA — verify `BOI-BIC-CHAMP-40-10` live;
   capital income/dividends are excluded).

If condition 1 is exceeded and the user has not provided other household earned
income, treat status as **unresolved** (`UNKNOWN_LMP_CHECK_OTHER_INCOME` in
`simulate_lmnp.mjs`) and ask before concluding.

**Consequences of LMP (or short-term tourist receipts exceeding URSSAF ceiling):**

- Mandatory affiliation to **URSSAF / SSI** social contributions (with minimum
  flat contributions even in deficit), instead of LMNP social levies (_PS_).
  Short-term tourist rentals above the statutory threshold _(verify on
  `urssaf.fr`)_ trigger URSSAF affiliation even when remaining LMNP for IR.
- Professional capital-gains regime (_plus-values professionnelles_, CGI art.
  151 septies — potential exemption after 5 years of LMP activity under receipt
  ceilings).
- LMP BIC deficits (excluding depreciation) offset general household income.

## Accounting, depreciation, TEOM and BOFiP 500 EUR HT rules (CGI art. 39 C)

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
    immediate expense deduction below the unit HT threshold _(verify for year N;
    historically 500 € HT)_ applies **only** to ongoing maintenance and unit
    renewals. **Initial furnishing** of a newly rented dwelling (or a complete
    furniture renewal) exceeding that threshold in aggregate **must be
    capitalized and depreciated** (typically over 5–10 years), even if each
    item costs less than 500 € HT individually.
  - **Component depreciation (_amortissement par composants_)**: land share
    _(typically 10–25 % depending on city/location; verify comparables, never
    0 %)_ is never depreciable. Verify any statutory cap enacted for year `N`.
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
     rate, historically 7.5 %)_ if higher;
   - works: actual eligible works or the statutory flat markup _(verify rate,
     historically 15 %)_ when owned for **more than 5 years**;
   - **minus** cumulative immovable depreciation deducted under Régime Réel
     when reintegration applies (CGI art. 150 VB III — furniture depreciation
     is excluded).
   - **Holding-period allowances** (`irAllowance`, `socialAllowance`) run from
     the **original purchase date** (`priorHoldingYears + holdingYears`), not
     from the LMNP start date!

## Administrative, start-date and local obligations (SIRET, CFE, mairie, lease)

- **Start-of-activity date & INPI / CFE consistency**:
  - Activity starts when the equipped dwelling is genuinely placed on the
    furnished-rental market (agency mandate, listing, or first lease — for a
    formerly owner-occupied property, when personal occupation ceased and
    rental commercialization began), **not** during prior personal renovation.
  - **Never pick or alter a date to reduce CFE or income tax.** When the INPI
    RNE start date differs from the first tenant's move-in date, report both
    transparently to the SIE rather than silently choosing the cheaper one.
- **SIRET**: register on INPI Guichet Unique (`procedures.inpi.fr`) within 15
  days of activity start.
- **CFE (`1447-C-SD` / `1447-C-K`)**: taxed in the **municipality of the rented
  property** (CGI art. 1473). Exempt in creation year (file `1447-C-SD` before
  Dec 31); 50 % base reduction in first taxed year; check low-receipts
  exemption ceiling _(verify for year N; historically 5 000 €)_.
- **Furniture list (Décret n° 2015-981)** & **local/DPE compliance**: 11
  mandatory furniture items; municipal registration, _changement d'usage_ /
  compensation, syndicate notice, _taxe de séjour_, and DPE rent-ban calendar.

## High-level alternatives (Unfurnished, SCI à l'IS, SARL de famille)

- **Unfurnished (_location nue_)**: no building depreciation, but _déficit
  foncier_ from renovation works offsets general income up to the statutory cap.
- **SCI à l'IS**: allows furnished rental in an SCI (habitual furnished rental
  taints an IR SCI with forced IS), but triggers professional capital gains on
  depreciated book value at resale and dividend taxation on cash extraction.
- **SARL de famille (IR)**: family-only corporate wrapper preserving IR/LMNP-like
  transparency and estate-planning flexibility.
