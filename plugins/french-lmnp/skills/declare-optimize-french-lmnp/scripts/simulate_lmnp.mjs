#!/usr/bin/env node
/**
 * Deterministic French LMNP/LMP simulator (zero dependencies).
 *
 * Every tax figure comes from ../rules: one file per income year, sales.json
 * by sale date, pending/ for acts not in force (shown apart, never mixed in).
 * An open year also needs dated proof that its law was read again (legalBasis).
 */
import {
  CATEGORIES,
  OWNERSHIPS,
  dec31,
  fullYears,
  isMissing,
  jan1,
  optNum,
  parseDay,
  readInput,
  reqEnum,
  reqNum,
  round2,
  runMain,
  yearOf,
  yearShare,
} from "./common.mjs";
import { buildLaw } from "./legal_check.mjs";
import { loadYear } from "./rules.mjs";

/** Below this average gap per year, no regime is announced as the winner. */
const MATERIAL_GAP_PER_YEAR = 100;
/** Land share is an estimate: the winner must survive this change. */
const LAND_SHARE_SENSITIVITY = 0.05;
/** Resale prices tested around the estimate, which is a guess years ahead. */
const SALE_PRICE_CHANGES = [-0.1, 0.1, 0.2, 0.3];
const INDIVISION_SOURCE =
  "https://bofip.impots.gouv.fr/bofip/1799-PGP.html/identifiant=BOI-BIC-DECLA-10-10-20-20260819";
const OWNERSHIP_NOTES = {
  indivision:
    "Home owned in indivision: excluded from micro-BIC, réel is mandatory (BOI-BIC-DECLA-10-10-20, § 80).",
  spouses_indivision:
    "Home owned by both spouses: in principle excluded from micro-BIC. A tolerance exists for a business run in the name of the only registered spouse (BOI-BIC-DECLA-10-10-20, § 80); it does not name furnished letting. Get the SIE to confirm before choosing micro-BIC.",
};
const REAL_ESTATE_KEYS = ["building", "works"];

const HELP = `Usage:
  node simulate_lmnp.mjs --file input.json | --json '<json>' | < input.json
  Option: --rules-dir <folder> (default: the bundled ../rules)

Tax figures are read from the rules files: never pass them here.

Always required:
  taxYear (income year, not the filing year)
  rentalCategory: ${CATEGORIES.join(" | ")}
  purchaseDate, rentalStartDate ("YYYY-MM-DD"; rentalStartDate = first let as furnished)
  annualReceipts (this property, tenant charges included)
  householdFurnishedReceipts (all furnished rentals of the household, this one included)

Required unless mode is "qualification" (status, micro-BIC and CFE only):
  deductibleExpenses (yearly, interest and accountant included, no depreciation)
  tmi (0.30 for 30 %)
  acquisitionPrice (deed price), landShare (0..1; list it in unverifiedAssumptions when estimated)

Required in some cases:
  otherHouseholdEarnedIncome       household furnished receipts above the LMP threshold, in any year:
                                   net taxable income, after the 10 % on salaries and other
                                   deductions; counted as the same every year
  householdShortTermReceipts       tourist rental, household furnished receipts above the URSSAF
                                   threshold: short-term lettings only, this one included
  otherSameCategoryReceipts        other furnished rentals: the owner's yearly receipts from those of
                                   the same category (0 if none); decides micro-BIC in later years
  cfeReferenceReceipts             other furnished rentals: all the owner's furnished receipts of N-2,
                                   or N-1 when the activity began then, scaled to 12 months
  classifiedInZoneB2OrC            classified_tourist in 2023 or 2024 (true / false)
  receiptsNMinus1, receiptsNMinus2 not the first year (owner's furnished receipts, same
                                   category, scaled to a full year, 0 if none)
  history                          rental started before taxYear:
    { "regimeUsed": "micro" }  or
    { "regimeUsed": "reel",
      "immovableDepreciationDeducted": { "building", "works" },
      "deferredDepreciation": { "building", "works", "furniture" },
      "deficits": [ { "year", "amount" } ] }
  depreciationPropertyBase         home owned before the year the letting starts: market value then
  ssiEstimatedRate                 LMP, or tourist receipts above the URSSAF threshold, in any year
  normalYear { receipts, deductibleExpenses }  resale after a first year that is not full
  legalBasis                       open year, or sale in or after an open year:
    checkedOn ("YYYY-MM-DD", at most 7 days old)
    acts: LF and LFSS of the open year and of the next one
      { act, year, status: in_force | adopted_not_promulgated | bill | not_tabled, url,
        publishedOn (in_force), lawNumber (in_force, when the url is not Légifrance),
        matchesPendingFile, appliesFromIncomeYear (act now in force that has a rules/pending file) }
    rechecked: { <rule>: { value, url, readFrom: page | pdf | search_extract } }
      (template: node rules.mjs checklist --year <N> --category <c> [--resale])

In qualification mode, deductibleExpenses and tmi are optional: with both, breakEven gives the
deduction from which réel beats micro-BIC (use it when the price or depreciation is unknown).

Optional:
  completionDate (bought before completion), accountingFees (part of deductibleExpenses)
  ownership: sole | spouses_indivision | indivision (co-owned home: no micro-BIC, except for spouses
      in some cases)
  acquisitionFees, acquisitionFeesMode: capitalize (default) | expense_year1
      (for an existing rental: what was done; a home owned before the letting: resale only)
  approvedManagementBody (réel, 2020 to 2022: true when a member of an approved body, or with an
      accountant holding the tax authority's authorisation; counted as false when missing)
  buildingAmortizationYears (30), furnitureValue, furnitureAmortizationYears (7), furnitureStartDate
  worksValue, worksAmortizationYears (10), worksStartDate
  exemptManagedResidence (true when the residence escapes reintegration and the pending cap)
  dwellingCapUsedElsewhere { standard, tourist } (EUR of the yearly household cap that other
      properties of each kind use)
  isPartOfPrimaryResidence, compareUnfurnished, loanInterest (needed for an unfurnished deficit)
  yearAmounts { "2023": { receipts, deductibleExpenses } } (real amounts of a given year)
  resale { saleDate, estimatedSalePrice, actualAcquisitionFees,
      ownerShares ([0.5, 0.5] for a couple: the surtax is judged per owner) }
  confidenceInputs { webVerified (false = offline), missingMaterialInputs [], unverifiedAssumptions [] }
`;

function readFacts(input) {
  const qualification =
    reqEnum(input, "mode", ["full", "qualification"], "full") ===
    "qualification";
  const taxYear = reqNum(input, "taxYear");
  const category = reqEnum(input, "rentalCategory", CATEGORIES);
  const purchase = parseDay(input.purchaseDate, "purchaseDate");
  const acquired = isMissing(input.completionDate)
    ? purchase
    : Math.max(purchase, parseDay(input.completionDate, "completionDate"));
  const start = parseDay(input.rentalStartDate, "rentalStartDate");
  if (start < acquired)
    throw new Error(
      "rentalStartDate is before purchaseDate or completionDate.",
    );
  if (yearOf(start) > taxYear)
    throw new Error("rentalStartDate is after taxYear.");
  const receipts = reqNum(input, "annualReceipts");
  const household = reqNum(input, "householdFurnishedReceipts");
  if (household < receipts)
    throw new Error("householdFurnishedReceipts must include annualReceipts.");
  const facts = {
    qualification,
    taxYear,
    category,
    tourist: ["classified_tourist", "unclassified_tourist"].includes(category),
    purchase,
    acquired,
    start,
    receipts,
    household,
    otherReceipts: household - receipts,
    startsThisYear: yearOf(start) === taxYear,
    otherIncome: optNum(input, "otherHouseholdEarnedIncome", null),
    ownership: isMissing(input.ownership)
      ? null
      : reqEnum(input, "ownership", OWNERSHIPS),
    zoneB2OrC: optBool(input, "classifiedInZoneB2OrC"),
    managementBody: optBool(input, "approvedManagementBody"),
    sale: null,
  };
  const { tourist, otherReceipts } = facts;
  facts.shortTerm = optNum(
    input,
    "householdShortTermReceipts",
    tourist && otherReceipts === 0 ? receipts : null,
  );
  if (
    facts.shortTerm !== null &&
    (facts.shortTerm < (tourist ? receipts : 0) ||
      facts.shortTerm > (tourist ? household : otherReceipts))
  )
    throw new Error(
      "householdShortTermReceipts must include this property when it is a tourist rental, and stay within householdFurnishedReceipts.",
    );
  facts.otherSame = optNum(
    input,
    "otherSameCategoryReceipts",
    otherReceipts === 0 ? 0 : null,
  );
  if (facts.otherSame > otherReceipts)
    throw new Error(
      "otherSameCategoryReceipts must be part of householdFurnishedReceipts, this property excluded.",
    );
  const withAmounts = !isMissing(input.deductibleExpenses);
  if (qualification && (!withAmounts || isMissing(input.tmi))) return facts;

  facts.expenses = reqNum(input, "deductibleExpenses");
  facts.accounting = optNum(input, "accountingFees");
  if (facts.accounting > facts.expenses)
    throw new Error("accountingFees must be part of deductibleExpenses.");
  facts.tmi = reqNum(input, "tmi", { max: 1 });
  if (qualification) return facts;
  facts.price = reqNum(input, "acquisitionPrice", { min: 1 });
  facts.landShare = reqNum(input, "landShare", { max: 1 });
  if (
    isMissing(input.depreciationPropertyBase) &&
    yearOf(facts.acquired) < yearOf(start)
  )
    throw new Error(
      'Missing "depreciationPropertyBase": the home was owned before the letting, so depreciation runs on its market value on rentalStartDate.',
    );
  facts.propertyBase = optNum(input, "depreciationPropertyBase", facts.price, {
    min: 1,
  });
  facts.ownedBefore = !isMissing(input.depreciationPropertyBase);
  facts.fees = optNum(input, "acquisitionFees");
  facts.feesMode = reqEnum(
    input,
    "acquisitionFeesMode",
    ["capitalize", "expense_year1"],
    "capitalize",
  );
  const years = (key, fallback) => optNum(input, key, fallback, { min: 1 });
  const assetStart = (key) =>
    isMissing(input[key]) ? start : Math.max(start, parseDay(input[key], key));
  facts.assets = {
    building: { years: years("buildingAmortizationYears", 30), start },
    works: {
      base: optNum(input, "worksValue"),
      years: years("worksAmortizationYears", 10),
      start: assetStart("worksStartDate"),
    },
    furniture: {
      base: optNum(input, "furnitureValue"),
      years: years("furnitureAmortizationYears", 7),
      start: assetStart("furnitureStartDate"),
    },
  };
  facts.history = readHistory(input, facts);
  // Expensed under réel before taxYear: out of the simulated years.
  facts.feesAlreadyDeducted =
    facts.feesMode === "expense_year1" &&
    !facts.startsThisYear &&
    input.history.regimeUsed === "reel";
  const elsewhere = input.dwellingCapUsedElsewhere ?? {};
  if (typeof elsewhere !== "object")
    throw new Error(
      '"dwellingCapUsedElsewhere" must be { "standard": EUR, "tourist": EUR }.',
    );
  facts.capUsedElsewhere = {
    standard: optNum(elsewhere, "standard"),
    tourist: optNum(elsewhere, "tourist"),
  };
  if (!isMissing(input.resale)) {
    const date = parseDay(input.resale.saleDate, "resale.saleDate");
    if (date <= start || yearOf(date) < taxYear)
      throw new Error("resale.saleDate must follow the letting and taxYear.");
    facts.sale = {
      date,
      price: reqNum(input.resale, "estimatedSalePrice"),
      fees: optNum(input.resale, "actualAcquisitionFees", facts.fees),
      ownerShares: input.resale.ownerShares ?? [1],
    };
    const { ownerShares } = facts.sale;
    if (
      !Array.isArray(ownerShares) ||
      !ownerShares.every((s) => Number.isFinite(s) && s > 0) ||
      Math.abs(ownerShares.reduce((sum, s) => sum + s, 0) - 1) > 0.001
    )
      throw new Error(
        '"resale.ownerShares" must list the share of each owner, 1 in total.',
      );
  }
  facts.amounts = readYearAmounts(input, facts);
  return facts;
}

function optBool(input, key) {
  if (isMissing(input[key])) return null;
  if (typeof input[key] !== "boolean")
    throw new Error(`"${key}" must be true or false.`);
  return input[key];
}

function readHistory(input, facts) {
  const empty = {
    deducted: { building: 0, works: 0 },
    deferred: { building: 0, works: 0, furniture: 0 },
    deficits: [],
  };
  if (facts.startsThisYear) return empty;
  if (isMissing(input.history))
    throw new Error(
      'Missing "history": the letting started before taxYear, so give the regime used and what was already depreciated, deferred or lost (see --help).',
    );
  const regime = reqEnum(input.history, "regimeUsed", ["micro", "reel"]);
  if (regime === "micro") return empty;
  const block = (name, keys) =>
    Object.fromEntries(
      keys.map((key) => [
        key,
        reqNum(input.history[name], key, { label: `history.${name}.${key}` }),
      ]),
    );
  const deducted = block("immovableDepreciationDeducted", REAL_ESTATE_KEYS);
  const deferred = block("deferredDepreciation", [
    ...REAL_ESTATE_KEYS,
    "furniture",
  ]);
  if (!Array.isArray(input.history.deficits))
    throw new Error('Missing "history.deficits" (use [] when there is none).');
  return {
    deducted,
    deferred,
    deficits: input.history.deficits
      .map((d) => ({
        year: reqNum(d, "year", { label: "history.deficits.year" }),
        amount: reqNum(d, "amount", { label: "history.deficits.amount" }),
      }))
      .sort((a, b) => a.year - b.year),
  };
}

/** Share of the year when the property is let, up to the sale. */
const letShare = (facts, year) =>
  yearShare(
    Math.max(jan1(year), facts.start),
    Math.min(dec31(year), facts.sale?.date ?? Infinity),
  );

/** Receipts and expenses of each year from taxYear to the sale. */
function readYearAmounts(input, facts) {
  const { taxYear } = facts;
  const lastYear = facts.sale ? yearOf(facts.sale.date) : taxYear;
  const firstShare = letShare({ ...facts, sale: null }, taxYear);
  let normal = { receipts: facts.receipts, expenses: facts.expenses };
  if (!isMissing(input.normalYear))
    normal = {
      receipts: reqNum(input.normalYear, "receipts"),
      expenses: reqNum(input.normalYear, "deductibleExpenses"),
    };
  else if (lastYear > taxYear && firstShare < 1)
    throw new Error(
      'Missing "normalYear": the first year is not a full one, so give the receipts and deductibleExpenses of a normal year.',
    );
  const amounts = {};
  for (let year = taxYear; year <= lastYear; year++) {
    const given = input.yearAmounts?.[year];
    const share = letShare(facts, year);
    if (year === taxYear)
      amounts[year] = { receipts: facts.receipts, expenses: facts.expenses };
    else if (!isMissing(given))
      amounts[year] = {
        receipts: reqNum(given, "receipts"),
        expenses: reqNum(given, "deductibleExpenses"),
      };
    else
      amounts[year] = {
        receipts: normal.receipts * share,
        expenses: normal.expenses * share,
      };
    // Ceilings are read on a full year.
    amounts[year].fullYearReceipts =
      share > 0 ? amounts[year].receipts / share : 0;
  }
  return amounts;
}

/** LMP and URSSAF tests of one year: both are made again each year. */
function qualifyYear(facts, rules, year) {
  // The letting is deemed to start on acquisition or completion, in days
  // over 365, even when the home was used otherwise first (BOI-BIC-CHAMP-40-10 § 170).
  // A sale that ends all lettings is scaled the same way (§ 200).
  const end =
    facts.sale && facts.otherReceipts === 0 ? facts.sale.date : Infinity;
  const share = yearShare(
    Math.max(jan1(year), facts.acquired),
    Math.min(dec31(year), end),
  );
  const receipts =
    year === facts.taxYear ? facts.receipts : facts.amounts[year].receipts;
  const total = receipts / share + facts.otherReceipts;
  let status = "LMNP";
  if (round2(total) > rules.lmpReceiptThreshold)
    status =
      facts.otherIncome === null
        ? "UNKNOWN_LMP_CHECK_OTHER_INCOME"
        : total > facts.otherIncome
          ? "LMP"
          : "LMNP";
  // Only short-term lettings count here (Service-Public F39451).
  const threshold = rules.shortTermUrssafThreshold;
  let shortTermOver = false;
  if (facts.tourist) {
    const known = facts.shortTerm !== null;
    const others = known ? facts.shortTerm - facts.receipts : 0;
    shortTermOver = receipts + others > threshold;
    if (!known && !shortTermOver && receipts + facts.otherReceipts > threshold)
      shortTermOver = null;
  }
  return {
    total,
    status,
    urssaf: status === "LMP" || shortTermOver === true,
    shortTermUnknown: status !== "LMP" && shortTermOver === null,
  };
}

function qualifyStatus(input, facts, law) {
  const rules = law.rulesFor(facts.taxYear);
  const byYear = Object.fromEntries(
    Object.keys(facts.amounts ?? { [facts.taxYear]: null }).map((key) => [
      key,
      qualifyYear(facts, law.rulesFor(Number(key)), Number(key)),
    ]),
  );
  const { total, status, urssaf, shortTermUnknown } = byYear[facts.taxYear];
  const ssiRate = optNum(input, "ssiEstimatedRate", null, { max: 1 });
  const years = Object.values(byYear);
  // Later years matter only when a resale result is given (LMNP throughout).
  const used = years.every((y) => y.status === "LMNP")
    ? years
    : [byYear[facts.taxYear]];
  if (!facts.qualification) {
    if (used.some((y) => y.shortTermUnknown))
      throw new Error(
        'Missing "householdShortTermReceipts": the household furnished receipts exceed the URSSAF threshold, but only short-term lettings count.',
      );
    if (used.some((y) => y.urssaf) && ssiRate === null)
      throw new Error(
        'URSSAF/SSI contributions apply here: verify and pass "ssiEstimatedRate" (urssaf.fr). The LMNP social rate would understate the tax.',
      );
  }
  const warnings = [];
  if (urssaf)
    warnings.push(
      "URSSAF/SSI contributions apply: ssiEstimatedRate is an estimate, check the minimum contributions too.",
    );
  if (shortTermUnknown)
    warnings.push(
      "Ask for householdShortTermReceipts: only short-term lettings count for the URSSAF threshold.",
    );
  if (!facts.tourist && facts.otherReceipts > rules.shortTermUrssafThreshold) {
    if (facts.shortTerm === null)
      warnings.push(
        "Ask whether the other furnished receipts are short-term lettings: above the URSSAF threshold they owe URSSAF/SSI contributions.",
      );
    else if (facts.shortTerm > rules.shortTermUrssafThreshold)
      warnings.push(
        "The other short-term lettings of the household exceed the URSSAF threshold: they owe URSSAF/SSI contributions, not modeled here.",
      );
  }
  if (status.startsWith("UNKNOWN"))
    warnings.push(
      "Household furnished receipts exceed the LMP threshold: ask for otherHouseholdEarnedIncome (net taxable income, after the 10 % on salaries) before concluding.",
    );
  if (facts.category === "chambre_hotes")
    warnings.push(
      "Guest rooms have their own URSSAF rule, not modeled: check urssaf.fr.",
    );
  return {
    status,
    urssaf,
    ssiRate,
    shortTermUnknown,
    byYear,
    socialRate: (year, yearRules) =>
      byYear[year].urssaf ? ssiRate : yearRules.socialContribRate,
    checks: {
      householdReceiptsForLmp: round2(total),
      lmpReceiptThreshold: rules.lmpReceiptThreshold,
      otherHouseholdEarnedIncome: facts.otherIncome,
      socialRegime: urssaf
        ? "URSSAF_SSI"
        : shortTermUnknown
          ? "UNKNOWN_ASK_SHORT_TERM_RECEIPTS"
          : "PRELEVEMENTS_SOCIAUX",
      effectiveSocialRateUsed: urssaf
        ? ssiRate
        : shortTermUnknown
          ? null
          : rules.socialContribRate,
      deficitOffsetRule:
        status === "LMP"
          ? "LMP_GENERAL_INCOME"
          : status === "LMNP"
            ? "LMNP_BIC_ONLY_10_YEARS"
            : "PENDING_LMP_QUALIFICATION",
      warnings,
    },
  };
}

/** Receipts of each past year that decide micro-BIC (CGI art. 50-0). */
function previousReceipts(input, facts) {
  // No other furnished rental: nothing was earned before the letting began.
  const before = (year) =>
    year < yearOf(facts.start) && facts.otherReceipts === 0 ? 0 : null;
  return {
    [facts.taxYear - 1]: optNum(
      input,
      "receiptsNMinus1",
      before(facts.taxYear - 1),
    ),
    [facts.taxYear - 2]: optNum(
      input,
      "receiptsNMinus2",
      before(facts.taxYear - 2),
    ),
  };
}

/** Lowest and highest receipts possible: a known amount, a range or unknown. */
const boundsOf = (v) =>
  v === null ? [0, Infinity] : Array.isArray(v) ? v : [v, v];

function microEligible(facts, previous, year, ceiling) {
  // CGI art. 50-0, 2: an indivision is taxed under réel, whatever its receipts.
  if (facts.ownership === "indivision") return false;
  const known = [previous[year - 1], previous[year - 2]].map(boundsOf);
  if (known.some(([, high]) => high <= ceiling))
    // Spouses: a tolerance only the SIE can confirm.
    return facts.ownership === "spouses_indivision" ? null : true;
  return known.every(([low]) => low > ceiling) ? false : null;
}

/** Micro-BIC allowance of a year, or the input that decides it. */
function allowanceOf(facts, rules, previous, year) {
  const zone = rules.classifiedZoneAllowance;
  const standard = { rate: rules.microBicAllowanceRate };
  if (
    !zone ||
    facts.category !== "classified_tourist" ||
    facts.zoneB2OrC === false
  )
    return standard;
  const [low, high] = boundsOf(previous[year - 1]);
  if (low > zone.previousYearReceiptCeiling) return standard;
  if (facts.zoneB2OrC === null)
    return { rate: null, missing: "classifiedInZoneB2OrC" };
  return high <= zone.previousYearReceiptCeiling
    ? { rate: zone.rate }
    : { rate: null, missing: "receiptsNMinus1" };
}

function cfeStatus(input, facts, rules) {
  // Not due for the year an establishment is created (BOI-IF-CFE-20-50-10 § 1).
  if (facts.startsThisYear) return "EXEMPT_CREATION_YEAR_FILE_1447_C_SD";
  // Receipts of N-2, or of N-1 when created then (F23547, BOI-IF-CFE-20-20-40-10).
  const lastYearStart = yearOf(facts.start) === facts.taxYear - 1;
  const reference = optNum(
    input,
    "cfeReferenceReceipts",
    facts.otherReceipts === 0
      ? optNum(
          input,
          lastYearStart ? "receiptsNMinus1" : "receiptsNMinus2",
          null,
        )
      : null,
  );
  if (reference !== null && reference <= rules.cfeExemptionReceiptCeiling)
    return "EXEMPT_LOW_RECEIPTS";
  if (input.isPartOfPrimaryResidence)
    return "POSSIBLE_EXEMPTION_PRIMARY_RESIDENCE";
  return reference === null ? "UNKNOWN_ASK_REFERENCE_RECEIPTS" : "LIABLE";
}

/** Straight-line depreciation of one asset for one year, prorated in days. */
function depreciationOf(asset, year, facts) {
  if (asset.base <= 0) return 0;
  const yearly = asset.base / asset.years;
  const share = (y) =>
    yearShare(
      Math.max(jan1(y), asset.start),
      Math.min(dec31(y), facts.sale?.date ?? Infinity),
    );
  let already = 0;
  for (let y = yearOf(asset.start); y < year; y++) already += yearly * share(y);
  return Math.max(0, Math.min(yearly * share(year), asset.base - already));
}

/** Yearly cap left for this dwelling: its category's, then the one for both. */
function capLeft({ capUsedElsewhere: used, tourist }, { cap, combinedCap }) {
  if (cap === null) return Infinity;
  const own = cap - (tourist ? used.tourist : used.standard);
  const both = (combinedCap ?? Infinity) - used.tourist - used.standard;
  return Math.max(0, Math.min(own, both));
}

/** Surcharge on réel profit without an approved body, for income tax only. */
const surchargeOf = (facts, rules) =>
  facts.managementBody ? 1 : rules.reelNonMemberFactor;

/**
 * Régime réel year by year. CGI art. 39 C: depreciation is limited to rent less
 * other charges; the excess is deferred, or lost when the year's rules say so.
 */
function runReel(facts, status, landShare, lawOf) {
  const assets = {
    ...facts.assets,
    building: {
      ...facts.assets.building,
      // Fees follow the price: their land part is not depreciable either. A home
      // owned before enters at its market value, without its old fees.
      base:
        (facts.propertyBase +
          (facts.feesMode === "capitalize" && !facts.ownedBefore
            ? facts.fees
            : 0)) *
        (1 - landShare),
    },
  };
  const deferred = { ...facts.history.deferred };
  const deducted = { ...facts.history.deducted };
  let deficits = facts.history.deficits.map((d) => ({ ...d }));
  let expiredDeficits = 0;
  const years = [];

  for (const [key, amounts] of Object.entries(facts.amounts)) {
    const year = Number(key);
    const rules = lawOf(year);
    const { urssaf } = status.byYear[year];
    const socialRate = status.socialRate(year, rules);
    const feesExpensed =
      facts.feesMode === "expense_year1" &&
      !facts.ownedBefore &&
      year === yearOf(facts.start)
        ? facts.fees
        : 0;
    const depreciation = Object.fromEntries(
      Object.entries(assets).map(([name, asset]) => [
        name,
        depreciationOf(asset, year, facts),
      ]),
    );
    // A statutory cap covers the dwelling (building and works), not furniture.
    const dwelling = depreciation.building + depreciation.works;
    const limit = Math.min(
      rules.maxRate === null
        ? Infinity
        : rules.maxRate * (assets.building.base + assets.works.base),
      capLeft(facts, rules),
    );
    const capExcess = Math.max(0, dwelling - limit);
    if (capExcess > 0)
      for (const name of REAL_ESTATE_KEYS)
        depreciation[name] *= limit / dwelling;

    const before = amounts.receipts - amounts.expenses - feesExpensed;
    const total =
      depreciation.building + depreciation.works + depreciation.furniture;
    const used = Math.min(Math.max(0, before), total);
    const ratio = total > 0 ? used / total : 0;
    let taxable = Math.max(0, before) - used;
    for (const name of REAL_ESTATE_KEYS)
      deducted[name] += depreciation[name] * ratio;

    const alive = deficits.filter(
      (d) => year - d.year <= rules.lmnpDeficitYears,
    );
    for (const d of deficits)
      if (!alive.includes(d)) expiredDeficits += d.amount;
    deficits = alive;
    let deficitsUsed = 0;
    for (const d of deficits) {
      const part = Math.min(d.amount, taxable);
      d.amount -= part;
      taxable -= part;
      deficitsUsed += part;
    }
    const deficit = Math.max(0, -before);
    if (deficit > 0) deficits.push({ year, amount: deficit });

    const pool = deferred.building + deferred.works + deferred.furniture;
    const deferredUsed = rules.oldExcessUsable
      ? Math.min(pool, taxable * rules.oldExcessShare)
      : 0;
    if (deferredUsed > 0) {
      taxable -= deferredUsed;
      for (const name of Object.keys(deferred)) {
        const part = (deferred[name] * deferredUsed) / pool;
        deferred[name] -= part;
        if (name in deducted) deducted[name] += part;
      }
    }
    const excess = total - used;
    if (!rules.newExcessLost)
      for (const name of Object.keys(deferred))
        deferred[name] += depreciation[name] * (1 - ratio);

    const base = Math.max(0, taxable);
    years.push({
      year,
      rulesOfYear: rules.fromYear,
      receipts: amounts.receipts,
      expenses: amounts.expenses,
      feesExpensed,
      socialRate,
      dwellingCap: rules.cap,
      depreciation,
      depreciationUsed: used,
      deficitsUsed,
      deferredUsed,
      excessDeferred: rules.newExcessLost ? 0 : excess,
      excessLost: (rules.newExcessLost ? excess : 0) + capExcess,
      deficit,
      taxable: base,
      incomeTax: base * surchargeOf(facts, rules) * facts.tmi,
      social: base * socialRate,
      csgSaving: urssaf ? 0 : base * rules.deductibleCsgRate * facts.tmi,
    });
  }
  return {
    years,
    deducted,
    expiredDeficits,
    buildingBase: assets.building.base,
  };
}

function runMicro(facts, status, previous, lawOf) {
  const receipts = { ...previous };
  return Object.entries(facts.amounts).map(([key, amounts]) => {
    const year = Number(key);
    const rules = lawOf(year);
    const { urssaf } = status.byYear[year];
    const socialRate = status.socialRate(year, rules);
    const { rate, missing } = allowanceOf(facts, rules, receipts, year);
    if (missing)
      throw new Error(
        `Missing "${missing}": in ${year}, a classified rental in zone B2 or C with low receipts the year before has a higher allowance.`,
      );
    const allowance = Math.min(
      amounts.receipts,
      Math.max(amounts.receipts * rate, rules.microBicMinAllowance),
    );
    const taxable = amounts.receipts - allowance;
    const eligible = microEligible(
      facts,
      receipts,
      year,
      rules.microBicCeiling,
    );
    // Each category has its ceiling: only receipts of the same one add up.
    receipts[year] = [
      facts.otherSame ?? 0,
      facts.otherSame ?? facts.otherReceipts,
    ].map((others) => amounts.fullYearReceipts + others);
    return {
      year,
      eligible,
      ceiling: rules.microBicCeiling,
      allowanceRate: rate,
      allowance,
      taxable,
      incomeTax: taxable * facts.tmi,
      social: taxable * socialRate,
      csgSaving: urssaf ? 0 : taxable * rules.deductibleCsgRate * facts.tmi,
    };
  });
}

const costOf = (y) => y.incomeTax + y.social - y.csgSaving;

function allowanceAt(steps, years) {
  const total = steps.reduce(
    (sum, { fromYear, toYear, rate }) =>
      sum + Math.max(0, Math.min(years, toYear) - fromYear + 1) * rate,
    0,
  );
  return Math.min(1, Math.round(total * 10000) / 10000);
}

function surtaxOn(gain, { threshold, brackets }) {
  if (gain <= threshold) return 0;
  const {
    upTo,
    rate,
    smoothingRate = 0,
  } = brackets.find((b) => b.upTo === null || gain <= b.upTo);
  return Math.max(
    0,
    rate * gain - (upTo === null ? 0 : smoothingRate * (upTo - gain)),
  );
}

/** Private capital gain (CGI art. 150 U to 150 VC and 1609 nonies G). */
function capitalGain(facts, sale, deducted, feesExpensed) {
  const years = fullYears(facts.purchase, facts.sale.date);
  const fifth = new Date(facts.purchase);
  fifth.setUTCFullYear(fifth.getUTCFullYear() + 5);
  const overFiveYears = facts.sale.date > fifth.getTime();
  const building =
    sale.reintegrateDepreciation && !facts.exemptResidence
      ? deducted.building
      : 0;
  // Fees already deducted from rent are not counted twice: flat amount only.
  const fees = Math.max(
    feesExpensed || facts.feesAlreadyDeducted ? 0 : facts.sale.fees,
    facts.price * sale.acquisitionFeesFlatRate,
  );
  // Works count for their cost less their own depreciation, or for the flat amount.
  const works = Math.max(
    facts.assets.works.base - deducted.works,
    overFiveYears ? facts.price * sale.worksFlatRate : 0,
  );
  const gain = Math.max(
    0,
    facts.sale.price - Math.max(0, facts.price - building) - fees - works,
  );
  const irAllowance = allowanceAt(sale.holdingAllowances.incomeTax, years);
  const socialAllowance = allowanceAt(sale.holdingAllowances.social, years);
  const net = gain * (1 - irAllowance);
  // Judged on the share of each owner (BOI-RFPI-TPVIE-20 § 30 to 50).
  const surtax = facts.sale.ownerShares.reduce(
    (sum, share) => sum + surtaxOn(net * share, sale.surtax),
    0,
  );
  return {
    years,
    irAllowance,
    socialAllowance,
    building,
    fees,
    works,
    gain,
    surtax,
    tax:
      net * sale.capitalGainIrRate +
      gain * (1 - socialAllowance) * sale.capitalGainSocialRate +
      surtax,
  };
}

/** Both regimes from taxYear to the sale (or for taxYear alone). */
function compute(facts, status, previous, law, landShare, scenario) {
  const lawOf = (year) => law.rulesFor(year, scenario);
  const reel = runReel(facts, status, landShare, lawOf);
  const micro = runMicro(facts, status, previous, lawOf);
  const taxSaving = micro.reduce(
    (sum, m, i) => sum + costOf(m) - costOf(reel.years[i]),
    0,
  );
  const accounting = facts.accounting * micro.length;
  const result = { reel, micro, taxSaving, accounting };
  result.annualGain =
    costOf(micro[0]) - costOf(reel.years[0]) - facts.accounting;
  if (facts.sale) {
    result.saleMicro = capitalGain(
      facts,
      law.sale,
      facts.history.deducted,
      false,
    );
    result.saleReel = capitalGain(
      facts,
      law.sale,
      reel.deducted,
      reel.years.some((y) => y.feesExpensed > 0),
    );
    result.extraSaleTax = result.saleReel.tax - result.saleMicro.tax;
    result.netGain = taxSaving - accounting - result.extraSaleTax;
  }
  return result;
}

/** Deduction (depreciation, old deficits) from which réel costs less than micro. */
function breakEven(facts, status, rules, allowanceRate) {
  const rate = status.socialRate(facts.taxYear, rules);
  if (
    facts.tmi === undefined ||
    rate === null ||
    status.shortTermUnknown ||
    allowanceRate === null
  )
    return null;
  const csg = status.urssaf ? 0 : rules.deductibleCsgRate * facts.tmi;
  const reelTmi = surchargeOf(facts, rules) * facts.tmi;
  const net = reelTmi + rate - csg;
  const microBase = Math.max(
    0,
    facts.receipts -
      Math.max(facts.receipts * allowanceRate, rules.microBicMinAllowance),
  );
  const before = facts.receipts - facts.expenses;
  // Réel taxable base that costs as much as micro, accountant included.
  const target =
    net > 0
      ? (microBase * (facts.tmi + rate - csg) - facts.accounting) / net
      : microBase;
  const needed = Math.max(0, before - target);
  return {
    resultBeforeDepreciation: round2(before),
    microTaxableBase: round2(microBase),
    microTotalTax: round2(microBase * (facts.tmi + rate)),
    reelTotalTaxWithoutDepreciation: round2(
      Math.max(0, before) * (reelTmi + rate),
    ),
    // Depreciation cannot take the result below zero.
    deductionNeededForReel:
      needed <= Math.max(0, before) ? round2(needed) : null,
    note: "Depreciation of the year, deferred depreciation and old deficits together. null: réel cannot win this year.",
  };
}

/** Figures left out that the script counts as zero and that favour one regime. */
function omittedInputs(input, facts, law) {
  const warnings = [];
  const omitted = (key, effect) => {
    if (isMissing(input[key])) warnings.push(`${key} not given: ${effect}`);
  };
  omitted(
    "ownership",
    "counted as a sole owner. A home owned in indivision is excluded from micro-BIC, with a tolerance for spouses.",
  );
  if (facts.expenses !== undefined)
    omitted("accountingFees", "the gain of réel is before the accountant.");
  if (facts.qualification) return warnings;
  if (
    Object.keys(facts.amounts).some(
      (year) => law.rulesFor(Number(year)).reelNonMemberFactor > 1,
    )
  )
    omitted(
      "approvedManagementBody",
      "counted as no: the income tax of réel is raised up to 2022. Ask.",
    );
  if (
    facts.sale?.fees > 0 &&
    !facts.startsThisYear &&
    input.history.regimeUsed === "reel"
  )
    omitted(
      "acquisitionFeesMode",
      "the sale counts the actual fees. Fees already expensed leave only the flat amount: ask.",
    );
  if (facts.startsThisYear && !facts.ownedBefore)
    omitted(
      "acquisitionFees",
      "réel is understated. Ask, and run capitalize and expense_year1.",
    );
  omitted("furnitureValue", "furniture depreciation is counted as zero.");
  return warnings;
}

/** When the regime can be chosen (CGI art. 50-0, 4). */
function regimeChoice(input, facts) {
  const year = facts.taxYear;
  const source =
    "https://bofip.impots.gouv.fr/bofip/1886-PGP.html/identifiant=BOI-BIC-DECLA-10-30-20220511";
  if (facts.ownership === "indivision")
    return {
      rule: "Home owned in indivision: réel applies by law, no option and no date limit to choose it.",
      sources: [INDIVISION_SOURCE],
    };
  if (facts.startsThisYear && facts.otherReceipts === 0)
    return {
      rule: `First year of activity: réel is chosen with the return for ${year} income, filed in ${year + 1}. It then runs until 31/12/${year + 1}.`,
      sources: [
        "https://entreprendre.service-public.gouv.fr/vosdroits/F32919",
        source,
      ],
    };
  return {
    rule: `To enter réel by option, or to leave it, for ${year}: before the filing deadline of the return for ${year - 1} income, in ${year}. After it, the regime of ${year} stays and the next choice is for ${year + 1}. If réel was mandatory in ${year - 1}, réel is chosen for ${year} with the return for ${year} income.`,
    sources: [source],
  };
}

const sideOf = (gain) => (gain >= 0 ? "REGIME_REEL" : "MICRO_BIC");

/** Winner, or TOO_CLOSE_TO_CALL when small or carried by the land share. */
function winner(gain, years, others) {
  const fragile = others.some((other) => sideOf(other) !== sideOf(gain));
  return Math.abs(gain) < MATERIAL_GAP_PER_YEAR * years || fragile
    ? "TOO_CLOSE_TO_CALL"
    : sideOf(gain);
}

function scoreConfidence(input, status, law, eligible) {
  const ci = input.confidenceInputs ?? {};
  const deductions = [];
  const lose = (points, reason) => deductions.push({ points: -points, reason });
  let cap = 100;
  if (law.legal.verdict === "UNVERIFIED") {
    cap = 60;
    lose(25, "Offline: the law of an open year was not checked today");
  }
  if (law.legal.pendingActs.length > 0)
    lose(10, `Not in force yet: ${law.legal.pendingActs.join(", ")}`);
  const missing = new Set(ci.missingMaterialInputs ?? []);
  if (status.status.startsWith("UNKNOWN")) {
    cap = 60;
    missing.add("otherHouseholdEarnedIncome");
  }
  if (status.shortTermUnknown) missing.add("householdShortTermReceipts");
  if (eligible === null)
    missing.add(
      input.ownership === "spouses_indivision"
        ? "micro-BIC for spouses confirmed by the SIE"
        : "receiptsNMinus1/receiptsNMinus2",
    );
  for (const name of missing) lose(10, `Missing material input: ${name}`);
  for (const name of ci.unverifiedAssumptions ?? [])
    lose(5, `Unverified assumption: ${name}`);
  for (const rule of law.legal.rulesToVerify)
    lose(5, `Rule still to verify: ${rule}`);
  for (const { rule } of law.legal.ruleDifferences)
    lose(5, `The page read today differs from the rules file: ${rule}`);
  if (law.legal.notReadInFull.length > 0)
    lose(
      5,
      `Read in a search extract only: ${law.legal.notReadInFull.join(", ")}`,
    );
  const total = 100 + deductions.reduce((sum, d) => sum + d.points, 0);
  return { score: Math.max(0, Math.min(total, cap)), deductions };
}

function unfurnished(input, facts, rules) {
  const rate = facts.tmi + rules.unfurnishedSocialContribRate;
  const microBase = facts.receipts * (1 - rules.microFoncierAllowanceRate);
  const net = facts.receipts - (facts.expenses - facts.accounting);
  const deficit = Math.max(0, -net);
  // Interest is set against rent first; its excess never reaches general income.
  let interestDeficit = 0;
  if (deficit > 0) {
    const interest = reqNum(input, "loanInterest");
    if (interest > facts.expenses)
      throw new Error("loanInterest must be part of deductibleExpenses.");
    interestDeficit = Math.max(0, interest - facts.receipts);
  }
  const general = Math.min(
    deficit - interestDeficit,
    rules.unfurnishedDeficitGeneralCap,
  );
  return {
    note: "Same receipts and charges as the furnished letting, before the CSG saving: an order of magnitude.",
    microFoncier: {
      eligible: facts.receipts <= rules.microFoncierCeiling,
      ceiling: rules.microFoncierCeiling,
      taxableBase: round2(microBase),
      totalTax: round2(microBase * rate),
    },
    reelFoncier: {
      taxableBase: round2(Math.max(0, net)),
      totalTax: round2(Math.max(0, net) * rate),
      foncierDeficit: round2(deficit),
      deficitOffsetAgainstGeneralIncome: round2(general),
      deficitCarryforward10Years: round2(deficit - general),
    },
  };
}

const roundAll = (value) =>
  typeof value === "number"
    ? round2(value)
    : Array.isArray(value)
      ? value.map(roundAll)
      : value !== null && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value).map(([k, v]) => [k, roundAll(v)]),
          )
        : value;

const yearRow = (y, micro) => ({
  ...roundAll({
    year: y.year,
    rulesOfYear: y.rulesOfYear,
    receipts: y.receipts,
    expenses: y.expenses,
    depreciation: y.depreciation,
    dwellingCap: y.dwellingCap,
    taxableReel: y.taxable,
    taxableMicro: micro.taxable,
    costReel: costOf(y),
    costMicro: costOf(micro),
  }),
  // A rate, not an amount: 0.186 must not become 0.19.
  socialRate: y.socialRate,
  microEligible: micro.eligible,
});

function resaleReport(
  facts,
  status,
  law,
  base,
  sensitivity,
  scenarioRun,
  byPrice,
  ownersUnknown,
) {
  const statuses = Object.entries(status.byYear).map(([y, s]) => [y, s.status]);
  if (statuses.some(([, s]) => s !== "LMNP"))
    return {
      withheld: true,
      reason: statuses.some(([, s]) => s === "LMP")
        ? "The household is LMP in at least one year. LMP deficits and sales (professional capital-gains regime, CGI art. 151 septies) are not modeled: give no sale tax and no long-term verdict. The status is tested each year; the one on the sale date decides the regime of the gain."
        : "LMNP or LMP is not settled in every year: ask for otherHouseholdEarnedIncome first.",
      statusByYear: Object.fromEntries(statuses),
    };
  if (yearOf(facts.sale.date) >= law.outdatedFrom)
    return {
      withheld: true,
      reason:
        "The act now published differs from the rules/pending file: update the rules files before any projection (references/live-legislation-protocol.md).",
    };
  const count = base.micro.length;
  const inForce = winner(base.netGain, count, sensitivity);
  const lost = base.micro.find((m) => m.eligible === false);
  let recommended = inForce;
  let ifPendingLawPasses;
  if (scenarioRun) {
    const result = winner(scenarioRun.netGain, count, []);
    ifPendingLawPasses = {
      act: `${law.scenario.act} ${law.scenario.year}`,
      status: law.scenario.statusNote,
      assumption: law.scenario.startDateNote,
      result,
      netGainReelVsMicro: round2(scenarioRun.netGain),
      years: scenarioRun.reel.years.map((y, i) =>
        yearRow(y, scenarioRun.micro[i]),
      ),
    };
    if (result !== inForce && inForce !== "TOO_CLOSE_TO_CALL")
      recommended = "UNRESOLVED_PENDING_LAW";
  }
  if (base.micro[0].eligible === false) recommended = "REGIME_REEL_MANDATORY";
  else if (base.micro.some((m) => m.eligible === null))
    recommended = "UNRESOLVED_MICRO_ELIGIBILITY";
  else if (lost) recommended = "MICRO_BIC_NOT_SUSTAINABLE";
  const { saleMicro, saleReel } = base;
  const both = (key) => ({
    micro: round2(saleMicro[key]),
    reel: round2(saleReel[key]),
  });
  const last = yearOf(facts.sale.date);
  return {
    recommendedRegime: recommended,
    lawInForceResult: inForce,
    netGainReelVsMicro: round2(base.netGain),
    netGainWithLandShareChanged: sensitivity.map(round2),
    bySalePrice: byPrice.map(({ change, price, netGain }) => ({
      change,
      salePrice: round2(price),
      result: winner(netGain, count, []),
      netGainReelVsMicro: round2(netGain),
    })),
    ...(lost ? { firstYearWithoutMicro: lost.year } : {}),
    taxSavingReelVsMicro: round2(base.taxSaving),
    extraAccountingCost: round2(base.accounting),
    extraSaleTax: round2(base.extraSaleTax),
    fullHoldingYears: saleReel.years,
    ...(yearOf(facts.sale.date) > facts.taxYear
      ? {
          headScope: `status, cfe, microBic and comparison describe ${facts.taxYear} only, not the whole period.`,
        }
      : {}),
    holdingAllowances: {
      irAllowance: saleReel.irAllowance,
      socialAllowance: saleReel.socialAllowance,
    },
    depreciationReintegrated: saleReel.building > 0,
    buildingDepreciationReintegrated: round2(saleReel.building),
    feesCounted: both("fees"),
    worksCounted: both("works"),
    grossGain: both("gain"),
    surtax: both("surtax"),
    ...(ownersUnknown && Math.max(saleMicro.surtax, saleReel.surtax) > 0
      ? {
          surtaxWarning:
            "ownerShares not given: the surtax is counted for a single owner. It is judged on the share of each spouse, partner or co-owner: ask, then run again.",
        }
      : {}),
    capitalGainTax: both("tax"),
    expiredDeficits: round2(base.reel.expiredDeficits),
    ...(last > law.lastYear
      ? {
          projectionAssumption: `Years after ${law.lastYear} use the ${law.lastYear} rules: later laws can change them.`,
        }
      : {}),
    years: base.reel.years.map((y, i) => yearRow(y, base.micro[i])),
    ...(ifPendingLawPasses ? { ifPendingLawPasses } : {}),
  };
}

function simulate(input) {
  loadYear(reqNum(input, "taxYear"));
  const facts = readFacts(input);
  facts.exemptResidence = Boolean(input.exemptManagedResidence);
  const law = buildLaw(
    input,
    facts.category,
    facts.sale ? input.resale.saleDate : null,
  );
  const rules = law.rulesFor(facts.taxYear);
  const status = qualifyStatus(input, facts, law);
  if (status.status === "LMP") law.scope.capApplies = false;
  const previous = previousReceipts(input, facts);
  const eligible = microEligible(
    facts,
    previous,
    facts.taxYear,
    rules.microBicCeiling,
  );
  const allowance = allowanceOf(facts, rules, previous, facts.taxYear);
  const head = {
    taxYear: facts.taxYear,
    legalStatus: law.legal,
    rentalCategory: facts.category,
    status: status.status,
    confidence: scoreConfidence(input, status, law, eligible),
    statusChecks: status.checks,
    cfe: {
      status: cfeStatus(input, facts, rules),
      form1447CSdRequired: facts.startsThisYear,
      exemptionReceiptCeiling: rules.cfeExemptionReceiptCeiling,
      ...(facts.startsThisYear && facts.otherReceipts > 0
        ? {
            otherRentals:
              "The other furnished rentals keep their own CFE: this status is for the new one only.",
          }
        : {}),
    },
    regimeChoice: regimeChoice(input, facts),
    omittedInputs: omittedInputs(input, facts, law),
    rulesUsed: law.figures,
  };
  const eligibility = {
    eligible,
    ceiling: rules.microBicCeiling,
    receiptsCompared: previous,
    reelMandatory: eligible === null ? null : !eligible,
    ...(OWNERSHIP_NOTES[facts.ownership]
      ? {
          ownershipWarning: OWNERSHIP_NOTES[facts.ownership],
          source: INDIVISION_SOURCE,
        }
      : {}),
    ...(eligible === false
      ? {}
      : facts.receipts + (facts.otherSame ?? 0) > rules.microBicCeiling
        ? {
            warning: `Receipts above the ${rules.microBicCeiling} EUR ceiling: a second year in a row above it makes réel mandatory the year after.`,
          }
        : facts.otherSame === null && facts.household > rules.microBicCeiling
          ? {
              warning: `Ask for otherSameCategoryReceipts: only receipts of the same category count for the ${rules.microBicCeiling} EUR ceiling.`,
            }
          : {}),
    allowanceRate: allowance.rate,
    ...(allowance.missing
      ? {
          allowanceQuestion: `Ask for ${allowance.missing}: a classified rental in zone B2 or C with low receipts the year before has a higher allowance.`,
        }
      : {}),
  };
  const even = breakEven(facts, status, rules, allowance.rate);
  if (facts.qualification)
    return {
      ...head,
      microBic: eligibility,
      ...(even ? { breakEven: even } : {}),
    };

  const run = (landShare, scenario) =>
    compute(facts, status, previous, law, landShare, scenario);
  const base = run(facts.landShare, null);
  const estimated = (input.confidenceInputs?.unverifiedAssumptions ?? []).some(
    (name) => /land/i.test(name),
  );
  const sensitivity = [-1, 1].map((sign) =>
    run(
      Math.min(1, Math.max(0, facts.landShare + sign * LAND_SHARE_SENSITIVITY)),
      null,
    ),
  );
  const scenarioRun =
    law.scenario && law.scope.capApplies
      ? run(facts.landShare, law.scenario)
      : null;
  const [reel] = base.reel.years;
  const [micro] = base.micro;
  const byLandShare = estimated ? sensitivity.map((r) => r.annualGain) : [];
  const annual = winner(base.annualGain, 1, byLandShare);
  let recommended = annual;
  let annualScenario = null;
  if (scenarioRun && facts.taxYear >= law.scenario.earliestIncomeYear) {
    annualScenario = winner(scenarioRun.annualGain, 1, []);
    if (annualScenario !== annual && annual !== "TOO_CLOSE_TO_CALL")
      recommended = "UNRESOLVED_PENDING_LAW";
  }
  if (facts.taxYear >= law.outdatedFrom) recommended = "UNRESOLVED_NEW_LAW";
  if (eligible === false) recommended = "REGIME_REEL_MANDATORY";
  else if (eligible === null) recommended = "UNRESOLVED_MICRO_ELIGIBILITY";
  else if (status.status.startsWith("UNKNOWN"))
    recommended = "UNRESOLVED_STATUS";

  return {
    ...head,
    microBic: {
      ...eligibility,
      ...roundAll({
        allowanceAmount: micro.allowance,
        taxableBase: micro.taxable,
        incomeTax: micro.incomeTax,
        socialContributions: micro.social,
        totalTax: micro.incomeTax + micro.social,
        deductibleCsgSavingNextYear: micro.csgSaving,
      }),
    },
    regimeReel: roundAll({
      resultBeforeDepreciation:
        reel.receipts - reel.expenses - reel.feesExpensed,
      acquisitionFeesExpensed: reel.feesExpensed,
      depreciableBuildingBase: base.reel.buildingBase,
      depreciation: reel.depreciation,
      depreciationDeducted: reel.depreciationUsed,
      previousDeficitsUsed: reel.deficitsUsed,
      previousDeferredDepreciationUsed: reel.deferredUsed,
      depreciationCarriedForward: reel.excessDeferred,
      depreciationLost: reel.excessLost,
      bicDeficitFromExpensesOnly: reel.deficit,
      taxableBase: reel.taxable,
      incomeTax: reel.incomeTax,
      socialContributions: reel.social,
      totalTax: reel.incomeTax + reel.social,
      deductibleCsgSavingNextYear: reel.csgSaving,
      accountingFees: facts.accounting,
    }),
    ...(even ? { breakEven: even } : {}),
    comparison: {
      recommendedRegime: recommended,
      ...(status.status.startsWith("UNKNOWN") ? { ifLmnp: annual } : {}),
      annualGainReelVsMicro: round2(base.annualGain),
      gainFormula:
        "tax saved, less the CSG saving difference, less accountingFees",
      materialGapPerYear: MATERIAL_GAP_PER_YEAR,
      ...(annualScenario
        ? {
            ifPendingLawPasses: {
              act: `${law.scenario.act} ${law.scenario.year}`,
              assumption: law.scenario.startDateNote,
              result: annualScenario,
              annualGainReelVsMicro: round2(scenarioRun.annualGain),
            },
          }
        : {}),
    },
    ...(input.compareUnfurnished
      ? { unfurnishedComparison: unfurnished(input, facts, rules) }
      : {}),
    ...(facts.sale
      ? {
          resaleImpact: resaleReport(
            facts,
            status,
            law,
            base,
            estimated ? sensitivity.map((r) => r.netGain) : [],
            scenarioRun,
            SALE_PRICE_CHANGES.map((change) => {
              const price = facts.sale.price * (1 + change);
              const sale = { ...facts.sale, price };
              return {
                change,
                price,
                netGain: compute(
                  { ...facts, sale },
                  status,
                  previous,
                  law,
                  facts.landShare,
                  null,
                ).netGain,
              };
            }),
            isMissing(input.resale.ownerShares),
          ),
        }
      : {}),
  };
}

if (process.argv.includes("--help") || process.argv.includes("-h"))
  process.stdout.write(HELP);
else runMain(() => simulate(readInput(HELP)));
