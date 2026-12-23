# Live Legislation Verification Protocol (France — LMNP / LMP)

French furnished-rental taxation changes almost every year through the Finance
Act (_Loi de Finances_), Social Security Finance Act (_LFSS_), triennial
micro-BIC threshold updates, and targeted laws (e.g. _loi Le Meur_). A model's
training memory is routinely one or two laws behind.

**Rule: never state a volatile French tax figure from memory.** Always verify
for the user's target tax year `N` on official sources, or give no number.

## Volatile parameters to verify for tax year `N`

| Parameter                                                                                                                                                                                                                                                                            | Official sources to check                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Micro-BIC ceilings & flat allowances by rental type (long-term, classified tourist, unclassified tourist, _chambre d'hôtes_)                                                                                                                                                         | `impots.gouv.fr`, `service-public.fr`, `bofip.impots.gouv.fr`                                                                     |
| LMNP vs LMP thresholds (receipts ceiling, comparison to earned income, treatment of pensions/ARE)                                                                                                                                                                                    | `bofip.impots.gouv.fr` (BOI-BIC-CHAMP-40-10), `legifrance.gouv.fr` (CGI art. 155 IV)                                              |
| Social contributions (_prélèvements sociaux_ rate for LMNP) and URSSAF/SSI trigger rules for LMP / high short-term receipts                                                                                                                                                          | `impots.gouv.fr`, `service-public.fr`, `urssaf.fr`                                                                                |
| Régime Réel amortization rules: component depreciation, `BOI-BIC-CHG-20-30-10` small-equipment unit HT threshold (and exclusion of initial furnishing), any statutory annual cap or max rate for year `N`, and CGI art. 39 C carryforward                                            | `legifrance.gouv.fr` (CGI art. 39 C, ann. III art. 38 quinquies), `bofip.impots.gouv.fr` (BOI-BIC-CHG-20-30-10), `impots.gouv.fr` |
| Resale capital-gains rules: private real-estate CG rates (IR + PS), holding-period allowances, 7.5 % / 15 % acquisition & works markups, surtax threshold (> 50 000 €), and reintegration of deducted immovable depreciation (incl. exemptions like student/senior/EHPAD residences) | `legifrance.gouv.fr` (CGI art. 150 VB / 150 VC / 1609 nonies G), `bofip.impots.gouv.fr`, `impots.gouv.fr`                         |
| Option deadline for Régime Réel (initial and renewal) and tax-return deadlines (`2031`/`2033`, `2042 C PRO`)                                                                                                                                                                         | `impots.gouv.fr`, `service-public.fr`                                                                                             |
| CFE exemption threshold (e.g. low-receipts exemption) and `1447-C-SD` deadline                                                                                                                                                                                                       | `impots.gouv.fr`, `service-public.fr`                                                                                             |
| Income tax brackets (_barème IR_) if needed to confirm TMI                                                                                                                                                                                                                           | `impots.gouv.fr`, `service-public.fr`                                                                                             |
| Optional comparison: Micro-foncier ceiling & allowance, general-income _déficit foncier_ cap                                                                                                                                                                                         | `impots.gouv.fr`, `service-public.fr`                                                                                             |

## Which law applies to tax year `N`

Do this before looking up any figure. Four texts decide the rules for income of
year `N`:

| Text              | Usually published | Why it matters for income `N`                        |
| ----------------- | ----------------- | ---------------------------------------------------- |
| LF and LFSS `N`   | End of year `N-1` | Set most rules in force during `N`                   |
| LF and LFSS `N+1` | End of year `N`   | Can change income tax or social levies on income `N` |

1. Find each text on `legifrance.gouv.fr` and note its _Journal officiel_ date.
   Also look for a supplementary act (_loi de finances rectificative_) and a
   targeted housing or tax law published since.
2. Give each text one status: `in_force` (published), `adopted_not_promulgated`
   (voted, awaiting the _Conseil constitutionnel_ or promulgation), `bill`, or
   `not_tabled`. For a text that is not in force, check
   `assemblee-nationale.fr`, `senat.fr` or `conseil-constitutionnel.fr`.
3. For every article that touches furnished rental, read its **entry into
   force** clause: "à compter de l'imposition des revenus de l'année X" decides
   the year, not the act's title. If the _Conseil constitutionnel_ ruled on the
   act, check that the article was not struck down.
4. Open the CGI article on `legifrance.gouv.fr` in the version in force for
   year `N`. A BOFiP page older than the last change to that article is
   outdated on that point: the law prevails.
5. While one of the four texts is not in force, label the verdict provisional,
   name the text and tell the user to re-check once it is published. Present
   its content only as a possible change, never in the simulation figures.

A check proves the state of the law on its date, nothing more. Repeat it when it
is more than 7 days old, and always before the user files a return.

## Verification procedure

1. **Lock tax year `N`** (the income year being declared or simulated, e.g.
   2025 income declared in spring 2026, or 2026 income declared in spring 2027).
   Always distinguish **income year** (_revenus de l'année N_) from **filing
   year** (_déclaration en N+1_).
2. **Search official domains first**: query with `site:impots.gouv.fr`,
   `site:service-public.fr`, `site:bofip.impots.gouv.fr`,
   `site:legifrance.gouv.fr`, or `site:urssaf.fr` plus the exact year `N`.
   Treat blogs, accounting SaaS articles, and forums as secondary leads only —
   never cite a blog as the primary authority when an official page exists.
3. **Open / read the primary page** before citing a figure; search snippets
   often mix two tax years or quote a draft amendment (_amendement PLF_) that
   was not enacted.
4. **Distinguish enacted law vs draft bill**:
   - Enacted: cite the exact law/article (e.g. _Loi de finances pour N_, CGI
     article) and date checked.
   - Pending/draft (_PLF N_ not yet promulgated): label it explicitly as
     `projet / non promulgué` and do not treat it as binding law.
5. **Cite every verified figure inline** with source URL and check date:
   `abattement micro-BIC 50 % ([service-public.fr](https://www.service-public.fr/...), vérifié le YYYY-MM-DD)`.

## Fallback when web access is unavailable

If web search or fetch tools are unavailable or blocked:

1. **Stop** before outputting any volatile threshold, allowance, social rate,
   or amortization cap.
2. **Explain clearly** that live verification on official French sources is
   required for tax year `N` and is currently unavailable.
3. **Provide the exact official entry points** for the user to verify:
   - `https://www.impots.gouv.fr` (rubrique _Particulier > Louer un bien immobilier_ et _Professionnel > BIC / CFE_)
   - `https://www.service-public.fr` (_Impôt sur le revenu - Revenus d'une location meublée_)
   - `https://bofip.impots.gouv.fr` (_BOI-BIC-CHAMP-40_ — Location en meublé)
   - `https://www.legifrance.gouv.fr` (_Code général des impôts_ : art. 39 C, 50-0, 150 VB, 155 IV)
   - `https://www.urssaf.fr` (_Économie collaborative / Loueurs de meublés_)
4. **Offer the next step**: ask the user to enable web access or paste the
   verified figures for year `N`. With pasted figures you did not check, run the
   script with `confidenceInputs.webVerified: false` and report the result as
   `UNVERIFIED`.
