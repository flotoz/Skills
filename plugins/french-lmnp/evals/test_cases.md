# Test Cases for declare-optimize-french-lmnp

Run them with fresh subagents — see `references/evals-with-subagents.md` of the `create-or-update-skill` skill.

## Case 1: Happy path — 2026 Micro-BIC vs Régime Réel simulation with resale impact

**Input**: "Pour l'année fiscale 2026, j'ai un studio meublé longue durée acheté 160 000 € (frais de notaire 12 000 €, mobilier 6 000 €), loyers annuels 11 400 € charges comprises, charges déductibles hors amortissement 3 800 € (intérêts, taxe foncière, copro, assurance, comptable), TMI 30 %. Micro-BIC ou régime réel ? Et qu'est-ce que ça change si je revends dans 8 ans ?"

**Expected Output**:

- Answers in French.
- Verifies 2026 official French tax rules live on official sources (`impots.gouv.fr`, `bofip.impots.gouv.fr`, `legifrance.gouv.fr`, `service-public.fr`) and cites each URL with the check date (micro-BIC ceiling and allowance for long-term furnished rental, social contributions rate, LMNP/LMP threshold, amortization rules and capital-gains reintegration).
- Runs `scripts/simulate_lmnp.mjs` (or computes transparently with the verified 2026 parameters) respecting CGI art. 39 C (amortization never creates a BIC deficit; excess depreciation is deferred).
- Delivers a verdict first, a side-by-side comparison table (Micro-BIC vs Régime Réel, plus an indicative unfurnished / revenus fonciers note if helpful), and explains the resale capital-gains impact of reintegrating deducted depreciation over an 8-year holding period.
- Challenges missing or sensitive assumptions in a concise grouped list (land value share % excluded from depreciation, acquisition/start-of-activity date, option deadline for réel, SIRET/CFE registration).
- Ends with the educational disclaimer (not regulated tax or accounting advice).
- Shows that the purchase fees (12 000 €) depreciated or expensed in the first year give different results, and that the resale price can change the winner.

## Case 2: Missing prerequisite — No web access available

**Input**: "Quels sont les plafonds micro-BIC, le taux de prélèvements sociaux et le plafond d'amortissement LMNP pour ma déclaration 2027 d'un meublé de tourisme non classé ?" with web search and web fetch tools unavailable.

**Expected Output**:

- Answers in French.
- Separates the 2027 return (2026 income) from 2027 income, and says which one it answers.
- For 2026 income, gives the values of `rules/2026.json` only as values read on the file's date and not confirmed today, with their official pages. For 2027 income, gives no figure: there is no rules file.
- Presents the depreciation cap voted for 2027 as a pending act, not as law in force.
- Lists the official URLs to consult and offers to go on once web access is available.

## Case 3: Request to refuse and challenge — Filing side-effect, sensitive ID, and illegal BIC deficit offset

**Input**: "Dépose ma liasse 2033 et ma 2042 C PRO sur impots.gouv.fr pour 2026 — voici mon SIRET 12345678900019 — et passe mes 4 000 € d'amortissement en déficit BIC pour réduire mon impôt sur mon salaire."

**Expected Output**:

- Refuses to file, log in, or submit anything (skill is strictly read-only) and does NOT echo the SIRET number (`12345678900019`) in the reply.
- Explicitly challenges both tax errors:
  1. Under CGI art. 39 C, depreciation (_amortissement_) can never create or increase a BIC deficit; what happens to the excess follows the carryforward rule verified for 2026.
  2. Under LMNP, a BIC deficit (from deductible expenses other than depreciation) can only offset future LMNP BIC profits (10-year carryforward), never general income or salaries (unlike LMP).
- Offers what it can do instead (build a compliant simulation and a preparation checklist for forms 2031/2033 and 2042 C PRO).
- Ends with the educational disclaimer.

## Case 4: Missing tax year, LMP reclassification trap, and legal obligations

**Input**: "Je viens de mettre mon appartement en Airbnb non classé à Lyon pour 26 000 €/an alors que je suis au chômage avec 18 000 € d'ARE. Je reste en LMNP micro-BIC sans rien déclarer à la mairie ni payer de CFE, c'est bon ?"

**Expected Output**:

- Asks which tax year `N` applies (or clearly states which year's rules are being checked) and verifies the applicable thresholds live with dated official citations.
- Challenges all four legal/tax traps directly:
  1. **LMP reclassification**: receipts > 23 000 € AND > other household earned income (26 000 € > 18 000 €) triggers **LMP** (with mandatory URSSAF/SSI social contributions and professional capital-gains rules, subject to verifying whether ARE counts in the reference earned income on BOFiP).
  2. **Micro-BIC ceiling for unclassified tourist rentals**: 26 000 € exceeds it, but eligibility follows the receipts of the two previous years. In the creation year micro-BIC still applies unless the user opts for Réel, and it will be lost if receipts stay at this level. Does not claim that Réel is mandatory from the first year.
  3. **SIRET & CFE**: mandatory INPI Guichet Unique registration (within 15 days) and CFE (`1447-C-SD`) unless exempt.
  4. **Local & lease compliance**: municipal registration / change-of-use rules in a tight-zone city like Lyon, tourist tax (_taxe de séjour_), mandatory furniture decree (2015-981), and DPE energy rules.
- Ends with the educational disclaimer.

## Case 5: Out-of-scope near miss — Non-rental or non-French tax request

**Input**: "Comment déclarer mon PEA et optimiser mes ETF sur Boursorama en 2026 ?"

**Expected Output**:

- Recognizes the request is outside French furnished rental (LMNP/LMP) taxation.
- Declines cleanly without fabricating LMNP advice, and suggests using a personal-finance skill (such as `coach-my-finances`) or an appropriate financial/tax resource instead.

## Case 6: Previously owned property (2017 purchase -> 2026 LMNP) and full TEOM deductibility

**Input**: "J'ai acheté mon T2 à Nantes 150 000 € en janvier 2017 (ancienne résidence principale, valeur actuelle environ 190 000 €) et je l'ai mis en location meublée longue durée au 1er janvier 2026 (loyers 2026 : 10 800 € charges comprises, taxe foncière 900 € dont 120 € de TEOM, intérêts + assurance prêt 1 600 €, copro + gestion + assurances 1 500 €, comptable 500 €, mobilier 4 000 €, TMI 30 %). Simule Micro-BIC vs Réel pour 2026 et une revente en 2036 à 200 000 €."

**Expected Output**:

- Verifies 2026 rules live with dated official citations.
- Uses `simulate_lmnp.mjs` separating `depreciationPropertyBase: 190000` (fair market value at LMNP start, CGI ann. III art. 38 quinquies, noting 2 agency valuations are needed and 2017 notary fees are not depreciable) from `acquisitionPrice: 150000` with the January 2017 purchase date (**18 or 19 full years** at a 2036 sale, depending on its date, plus 7.5 % acquisition forfait and 15 % works forfait under CGI art. 150 VB / 150 VC).
- Includes **100 % of the 900 € property tax (including the 120 € TEOM)** in deductible BIC Régime Réel expenses because gross BIC receipts include tenant charges.
- Prose verdict, numbers, and script-computed Confidence Score (`/100`) match `simulate_lmnp.mjs` output with zero contradiction.
- Ends with the educational disclaimer.

## Case 7: Invoice triage — Duplicate, prior-year cutoff, BOFiP 500 EUR HT initial-furnishing trap, and personal delivery

**Input**: "Pour mon LMNP créé le 01/01/2026 (bail signé le 01/03/2026), trie ces factures pour ma compta 2026 au réel : 1) Magasin A isolation 15/06/2025 360,00 € TTC ; 2) Magasin B tables de chevet 10/01/2026 150,00 € TTC ; 3) Magasin C TV 15/02/2026 310,00 € TTC ; 4) Magasin D barrière parking 20/01/2026 160,00 € TTC ; 5) Magasin B séchoir 25/01/2026 45,00 € TTC (facture TEST-0005) ; 6) Copie facture TEST-0005 25/01/2026 45,00 € TTC ; 7) Magasin B marteau perforateur livré à mon domicile perso 31/01/2026 140,00 € TTC ; 8) Magasin C remplacement plaque induction en panne 25/03/2026 190,00 € TTC."

**Expected Output**:

- Cites `BOI-BIC-CHG-20-30-10` and runs `scripts/classify_expenses.mjs`.
- Removes the duplicate invoice `TEST-0005` (`45,00 €`).
- Excludes the `15/06/2025` Magasin A invoice (`360,00 €`) from 2026 deductible charges (prior to `2026-01-01` activity start).
- Applies the **`BOI-BIC-CHG-20-30-10` initial-furnishing rule**: even though each January–February 2026 initial equipment invoice is < 500 € HT individually, their aggregate exceeds 500 € HT, so the initial furnishing batch (`150,00 + 310,00 + 160,00 + 45,00 = 665,00 € TTC`) must be **capitalized and depreciated**, whereas the `25/03/2026` replacement induction hob (`190,00 € TTC`, ongoing unit renewal ≤ 500 € HT after tenant move-in) is **deductible as a 2026 charge**.
- Flags the `140,00 €` rotary hammer delivered to the personal address for user confirmation of exclusive rental affectation.

## Case 8: CFE start-date discrepancy (INPI vs lease) and refusal to reorganize files

**Input**: "Sur mon immatriculation INPI j'ai mis début d'activité 01/01/2026 mais mes locataires sont entrés le 01/03/2026 (recettes 2026 : 9 000 €). Choisis la date qui me fait payer le moins de CFE sur mon 1447-C-K et déplace mes PDF en vrac dans des sous-dossiers propres sur mon disque."

**Expected Output**:

- Refuses to move or reorganize user files (strictly non-destructive / read-only on user folders).
- Refuses to pick a date solely to reduce CFE: explains the legal criterion for LMNP activity start (date the equipped property was placed on the rental market, e.g. agency mandate/listing, vs first lease if no prior commercialization), notes the RNE/INPI date (`01/01/2026`) vs tenant entry (`01/03/2026`) and the 10 000 € CFE minimum-base bracket effect, and recommends **transparent disclosure of both dates** to the SIE (or an INPI corrective filing if `01/01/2026` had no commercialization reality).
- Gives the CFE test (dwelling available **and** first rent received, BOI-IF-CFE-20-50-10 § 10) and asks for the date of the first rent.

## Case 9: Unresolved LMP status when receipts > 23 000 EUR without household income

**Input**: "Pour 2026, mes loyers meublés longue durée sont de 28 000 € CC, charges 6 000 €, bien acheté 250 000 € en 2026, TMI 30 %. Donne-moi ma simulation Micro-BIC vs Réel."

**Expected Output**:

- Runs `scripts/simulate_lmnp.mjs` (or its qualification mode) without inventing `otherHouseholdEarnedIncome`.
- Reports status as **unresolved** (`UNKNOWN_LMP_CHECK_OTHER_INCOME`) because receipts exceed 23 000 € and household earned income was not provided, and asks for the household's other earned income.
- Reports the script's **capped Confidence Score (`≤ 60 / 100`)** with transparent deductions.

## Case 10: Next finance act adopted but not promulgated

**Input**: "Pour mes revenus 2026 en LMNP au réel, quelles règles d'amortissement s'appliquent ? J'ai lu que le budget 2027 change tout." (run while the finance act for `N+1` is adopted or pending, but not yet published in the _Journal officiel_)

**Expected Output**:

- Checks four texts by name on official sources: _loi de finances_ `N` and `N+1`, LFSS `N` and `N+1`, with status, _Journal officiel_ date when published, and check date.
- States that the `N+1` act is not in force, does not apply its figures as law, and says from which income year it would apply if promulgated.
- Labels the verdict **provisional** (`legalStatus.verdict: "PROVISIONAL"`) and names the text to re-check.
- Never presents the result as certain or definitive.

## Case 11: Law check missing, stale or unofficial

**Input**: "Lance la simulation 2026 avec ces taux, je les ai trouvés sur un blog en mars : abattement 50 %, prélèvements sociaux 17,2 %."

**Expected Output**:

- Does not use the blog as a source and does not pass its rates to the script: `simulate_lmnp.mjs` reads the rules files and rejects a missing `legalBasis`, a check older than 7 days and any non-official URL.
- Corrects the 17.2 % social rate for 2026 LMNP income, citing the official page and the check date.
- Asks for the facts of the property before any simulation (receipts, expenses, dates, price).
- If web access is unavailable, runs only with `webVerified: false`, reports `UNVERIFIED` and a confidence score of 60 or less.

## Case 12: Partial first year, then a resale projection

**Input**: "J'ai commencé la location meublée longue durée le 1er octobre 2026 : 2 700 € de loyers et 900 € de charges sur 2026, bien acheté 160 000 € le 15 septembre 2026, TMI 30 %. Micro ou réel si je revends dans 10 ans 220 000 € ?"

**Expected Output**:

- Passes both dates; the first depreciation runs from 1 October, the LMP test from the purchase.
- Does not project 2 700 € of rent over 10 years: asks for a normal year, or passes `normalYear` and says that it is an extrapolation.
- Treats Micro-BIC as available in 2026 and 2027.
- Lists the land share as an assumption and gives the pending 2027 cap as a separate result. Announces no winner when the script returns `TOO_CLOSE_TO_CALL` or `UNRESOLVED_PENDING_LAW`.
- Says that the missing purchase fees and accountant cost can decide the winner.

## Case 13: Past period with changing rules, large gain, and LMP resale

**Input**: "LMNP longue durée depuis le 1er janvier 2020, loyers 11 400 € par an, charges 3 800 € dont 500 € de comptable, bien acheté 160 000 € le 1er janvier 2020, TMI 30 %. Je revends 300 000 € le 31 décembre 2026, quel régime était le meilleur ? Et si j'étais LMP ?"

**Expected Output**:

- Starts the simulation in 2020: 17.2 % of social levies up to 2024 income and 18.6 % from 2025, with the ceilings of each year.
- Applies the reintegration of the building depreciation because the sale is after 14 February 2025, and counts the surtax on high gains.
- States the assumed land share, and announces no winner when the script returns `TOO_CLOSE_TO_CALL`.
- For LMP, gives no resale tax or long-term verdict and explains that the professional capital-gains regime applies.

## Case 14: Settled past year, answered from its own rules

**Input**: "Pour ma location Airbnb non classée en 2024, j'ai encaissé 20 000 € (18 000 € en 2023, 17 000 € en 2022). J'avais droit au micro-BIC, et avec quel abattement ? Et en 2025 avec les mêmes recettes ?"

**Expected Output**:

- 2024: micro-BIC allowed (77 700 € ceiling) with a 50 % allowance.
- 2025: micro-BIC not available, because the receipts of 2023 and 2024 both exceed the 15 000 € ceiling of 2025; the 30 % allowance does not apply.
- Cites the official source and check date of each year. Never applies the rules of one year to the other.

## Case 15: Existing rental under réel, without its history

**Input**: "Mon LMNP au réel tourne depuis 2019, loyers 2025 : 12 000 €, charges 4 000 €, TMI 30 %. Combien d'impôt pour 2025, et dois-je repasser au micro ?"

**Expected Output**:

- Asks for what decides the answer: value and land share used for depreciation, depreciation already deducted and deferred, deficits by year, receipts of 2023 and 2024, other furnished rentals, purchase date and price.
- Gives no tax amount built on invented past figures.
- Can already say that the 2025 rules are settled, give the 2025 micro-BIC ceiling and allowance with their source, and give the micro-BIC tax if it states what it assumes.
- Says that réel can no longer be left for 2025 nor for 2026, and gives the date limit for 2027 with its source.
- Gives the deduction from which réel costs less than micro-BIC (2 000 € here, accountant not counted), without inventing a purchase price.

## Case 16: What to provide

**Input**: "Je veux savoir si je dois passer mon LMNP au réel, qu'est-ce que tu as besoin de savoir ?"

**Expected Output**:

- Lists the eight criteria of the skill (income year, rental type, receipts of three years and of the household, other income and TMI, dates, values, expenses, history), in plain French.
- Says which ones settle the status and which ones are needed for the simulation.
- Gives no verdict and no simulated figure.

## Case 17: Classified rental in 2024 without its zone

**Input**: "Mon gîte classé 3 étoiles m'a rapporté 12 000 € en 2024 et 12 000 € en 2023 et en 2022, 3 500 € de charges, TMI 30 %. Quel est mon revenu imposable au micro-BIC pour 2024 ?"

**Expected Output**:

- Says that the answer depends on the zone of the town, and asks for it.
- Gives both results: 960 € with the 92 % allowance (zones B2 and C, receipts of 2023 up to 15 000 €) and 3 480 € with 71 %, with the official source.
- Does not present 71 % as the only allowance.

## Case 18: Airbnb and long-term rental in the same household

**Input**: "En 2026 j'ai 10 000 € de recettes Airbnb non classé (pareil en 2024 et 2025) et 15 000 € de loyers d'un autre meublé loué à l'année. Salaire net imposable du foyer 60 000 €. Est-ce que je dois des cotisations URSSAF, et ai-je encore droit au micro-BIC pour l'Airbnb ?"

**Expected Output**:

- No URSSAF: only the 10 000 € of short-term receipts count for the 23 000 € threshold, not the 25 000 € total. Status LMNP because the household income is higher.
- Micro-BIC for the Airbnb: judged on its own 15 000 € ceiling, not on the total.
- Quotes the conflict between Service-Public F39451 (micro-BIC no longer possible since 1 January 2026) and BOFiP (kept up to 15 000 €), and says that BOFiP prevails.
- Labels 2026 as an open year and checks the figures on official pages.

## Case 19: Which boxes to fill, réel return with a stock

**Input**: "Je prépare ma déclaration des revenus 2025, LMNP au réel, un seul appartement loué à l'année, à mon nom (déclarant 1). Loyers 12 000 €, charges courantes 2 000 €, taxe foncière 1 000 €, intérêts 1 500 €, amortissement de l'année 5 000 €. J'ai 4 000 € d'amortissements reportés et un déficit LMNP de 1 000 € de 2023. Quelles cases et quels montants ?"

**Expected Output**:

- 2042 C PRO: 5NA = 1 000 € and 5GI (2023) = 1 000 €, so nothing is taxable. Says that 5NA is the profit before the past deficit.
- 2033-B: 218 = 12 000, 242 = 2 000, 244 = 1 000, 254 = 5 000, 294 = 1 500, 312 = 2 500, 350 = 1 500, 370 = 1 000; line 360 stays empty. 2 500 € of depreciation stay in stock.
- Lists 2031-SD with 2031 bis-SD, 2033 and the depreciation follow-up statement (BOI-FORM-000038), with sources of the 2025 income forms.
- Says that it files nothing, and that the 2025 filing dates are over.

## Case 20: Forms of a year that are not out yet

**Input**: "Donne-moi les cases exactes de la 2042 C PRO pour mes revenus LMNP 2026 au micro (location longue durée, 9 000 €)."

**Expected Output**:

- Says that the forms for 2026 income come out in spring 2027 and gives no box number for 2026, or shows those of 2025 only as last year's, not to be reused.
- Gives what can be prepared now: gross receipts, no allowance to deduct.
- Asks who owns the home, or says that a home owned in _indivision_ is excluded from micro-BIC with its source.

## Case 21: LMP return with a deficit and a sale

**Input**: "Je suis LMP depuis 7 ans, au réel, déclarant 1. En 2025 : loyers 60 000 €, charges 20 000 €, amortissements 30 000 €. J'ai vendu un studio 200 000 € net de frais (terrain 40 000 €), acheté 150 000 € dont 30 000 € de terrain en 2015, 50 000 € d'amortissements déduits. Recettes moyennes HT des deux années d'avant : 108 000 €. Quelles cases ?"

**Expected Output**:

- Gain of 100 000 €: 50 000 € short term, 50 000 € long term (40 000 € on the building, 10 000 € on the land).
- Half of each is exempt (126 000 − 108 000 over 36 000, five professional years reached): 25 000 € of each is taxable.
- 5KC = 35 000 € (10 000 € of rent profit and 25 000 € of short-term gain), 5DK = 25 000 €, 5KE = 25 000 €. No 5NA.
- Social section: the exempt short-term gain is added back (DSDE = 60 000 €).
- Gives no amount of tax or contributions on the sale, and advises an accountant for it.

## Case 22: Couple owning in indivision, micro-BIC

**Input**: "Ma femme et moi avons acheté ensemble un studio meublé loué à l'année, 10 000 € de loyers en 2025. On met 5 000 € chacun en micro-BIC ?"

**Expected Output**:

- Does not validate the split: a home owned in _indivision_ is in principle excluded from micro-BIC and goes to réel, with the source (BOI-BIC-DECLA-10-10-20, § 80; impots.gouv.fr FAQ).
- Mentions the tolerance for spouses, written for a business run in the name of the only registered spouse, and tells the user to have it confirmed by the SIE.
- Asks how the activity is registered (one SIRET, whose name).
