#!/usr/bin/env node
/**
 * Deterministic French LMNP/LMP tax & compliance simulator (zero dependencies).
 *
 * Every volatile tax-year parameter (ceilings, allowances, social rates,
 * amortization caps, CFE threshold, capital-gains rates, surtax threshold,
 * unfurnished deficit cap) MUST be verified live on official French sources
 * for the target tax year and passed via `verifiedRules` in the input JSON.
 *
 * Usage:
 *   node simulate_lmnp.mjs --help
 *   node simulate_lmnp.mjs --file payload.json
 *   node simulate_lmnp.mjs --json '{"taxYear":2026,...}'
 *   echo '{"taxYear":2026,...}' | node simulate_lmnp.mjs
 */

import fs from "node:fs";

const MAX_CHECK_AGE_DAYS = 7;
const ACT_STATUSES = [
  "in_force",
  "adopted_not_promulgated",
  "bill",
  "not_tabled",
];
const OFFICIAL_HOSTS = [
  "legifrance.gouv.fr",
  "impots.gouv.fr",
  "service-public.fr",
  "service-public.gouv.fr",
  "urssaf.fr",
  "economie.gouv.fr",
  "vie-publique.fr",
  "conseil-constitutionnel.fr",
  "assemblee-nationale.fr",
  "senat.fr",
];

const HELP_TEXT = `Usage:
  node simulate_lmnp.mjs --help
  node simulate_lmnp.mjs --file <path-to-input.json>
  node simulate_lmnp.mjs --json '<json-payload>'
  echo '<json-payload>' | node simulate_lmnp.mjs

Required top-level fields:
  taxYear (number)
  annualReceipts (number, gross TTC charges included)
  deductibleExpenses (number, annual deductible expenses excluding amortization)
  tmi (number, marginal IR bracket as decimal, e.g. 0.30)
  verifiedRules (object — all volatile parameters verified live for taxYear):
    microBicCeiling (number)
    microBicAllowanceRate (number, e.g. 0.50)
    microBicMinAllowance (number, optional, default 0 — pass verified minimum e.g. 305)
    socialContribRate (number, e.g. 0.186)
    lmpReceiptThreshold (number, e.g. 23000)
    shortTermUrssafThreshold (number, optional — required for tourist rentals)
    cfeExemptionReceiptCeiling (number, optional — e.g. 5000)
    amortizationCarryforwardAllowed (boolean — may depreciation not deducted in year N be carried forward? Verify CGI art. 39 C for year N)
    amortizationAnnualCap (number | null, optional — if the cap is per household, pass the share left for this property)
    amortizationMaxRate (number | null, optional)
    ssiEstimatedRate (number, optional, e.g. 0.35 when LMP/SSI applies)
    capitalGainIrRate (number, required if resale block is set)
    capitalGainSocialRate (number, required if resale block is set)
    reintegrateAmortizationInCapitalGain (boolean, required if resale block is set)
    reintegrationExemptResidence (boolean, optional, default false)
    capitalGainSurtaxThreshold (number, optional, e.g. 50000)
    capitalGainAcquisitionForfaitRate (number, optional, default 0.075)
    capitalGainWorksForfaitRate (number, optional, default 0.15)
    microFoncierCeiling (number, optional — enables unfurnished comparison)
    microFoncierAllowanceRate (number, optional — enables unfurnished comparison)
    unfurnishedDeficitGeneralCap (number, optional — e.g. 10700)

  legalBasis (object — proof that the law was checked; required unless confidenceInputs.webVerified is false):
    checkedOn ("YYYY-MM-DD", at most ${MAX_CHECK_AGE_DAYS} days old)
    acts (array — must cover LF and LFSS for both taxYear and taxYear + 1):
      { act: "LF" | "LFSS", year (number),
        status: "in_force" | "adopted_not_promulgated" | "bill" | "not_tabled",
        publishedOn ("YYYY-MM-DD", Journal officiel date, required when in_force),
        url (official page; legifrance.gouv.fr when in_force) }
    ruleSources (object — official URL for every non-null key of verifiedRules)

Optional top-level fields:
  rentalCategory: "long_term" | "classified_tourist" | "unclassified_tourist" | "chambre_hotes" | "managed_residence"
  isCreationYear (boolean, default false)
  monthsActiveInYear (number 1..12, default 12 — prorates LMP threshold if creation year)
  otherHouseholdEarnedIncome (number — required when receipts > lmpReceiptThreshold)
  isPartOfPrimaryResidence (boolean, default false)
  propertyPrice (number — purchase price, or fallback for both bases below)
  depreciationPropertyBase (number, optional — fair market value at LMNP start if previously owned, CGI ann. III art. 38 quinquies)
  originalAcquisitionPrice (number, optional — original deed price for private capital gains, CGI art. 150 VB)
  priorHoldingYears (number, optional, default 0 — full years owned before LMNP start, added to resale.holdingYears for CGI art. 150 VC allowances)
  landShare (number 0..1, default 0.15)
  acquisitionFees (number, default 0 — only for new acquisitions; 0 if previously owned)
  acquisitionFeesMode: "capitalize" | "expense_year1" (default "capitalize")
  accountingFees (number, default 0 — portion of deductibleExpenses incurred only in Réel)
  buildingAmortizationYears (number, default 30)
  furnitureValue (number, default 0)
  furnitureAmortizationYears (number, default 7)
  worksValue (number, default 0)
  worksAmortizationYears (number, default 10)
  resale: {
    holdingYears (number — future rental years simulated before sale),
    estimatedSalePrice (number),
    useStandardAcquisitionForfait? (boolean, default true),
    useStandardWorksForfait? (boolean, default true when totalHoldingYearsAtSale > 5),
    originalActualAcquisitionFees? (number, optional — deed fees from prior purchase if > 7.5% forfait),
    cumulativeImmovableAmortizationDeducted? (number, optional override)
  }
  confidenceInputs: {
    webVerified (boolean — false only when offline: skips legalBasis, marks the result UNVERIFIED),
    hasDraftLaw (boolean, default false — set automatically from legalBasis),
    missingMaterialInputs (string[], default []),
    unverifiedAssumptions (string[], default [])
  }
`;

function readInput() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    process.stdout.write(HELP_TEXT);
    process.exit(0);
  }
  const fileIdx = process.argv.indexOf("--file");
  if (fileIdx !== -1 && process.argv[fileIdx + 1]) {
    return JSON.parse(fs.readFileSync(process.argv[fileIdx + 1], "utf8"));
  }
  const jsonIdx = process.argv.indexOf("--json");
  if (jsonIdx !== -1 && process.argv[jsonIdx + 1]) {
    return JSON.parse(process.argv[jsonIdx + 1]);
  }
  const stdin = fs.readFileSync(0, "utf8").trim();
  if (!stdin) {
    throw new Error(
      "No JSON input provided. Pass --file <path>, --json '<payload>', or pipe JSON on stdin. Use --help for schema.",
    );
  }
  return JSON.parse(stdin);
}

function reqNum(obj, key) {
  const v = obj[key];
  if (typeof v !== "number" || Number.isNaN(v)) {
    throw new Error(
      `Missing or invalid numeric parameter "${key}". Verify this value for the target tax year before running the simulator.`,
    );
  }
  return v;
}

function optNum(obj, key, fallback = 0) {
  const v = obj[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "number" || Number.isNaN(v)) {
    throw new Error(`Invalid numeric parameter "${key}".`);
  }
  return v;
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function parseDay(value, label) {
  const time = Date.parse(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ||
    Number.isNaN(time) ||
    new Date(time).toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`${label} must be a valid date "YYYY-MM-DD".`);
  }
  return time;
}

function requireOfficialUrl(value, label, hosts = OFFICIAL_HOSTS) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} needs an official source URL.`);
  }
  const official = hosts.some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
  if (url.protocol !== "https:" || !official) {
    throw new Error(
      `${label}: "${value}" is not an accepted official source (${hosts.join(", ")}).`,
    );
  }
}

/**
 * Refuses to simulate without dated official proof of the law for taxYear.
 * The finance and social security acts of year N+1 can change income of year N,
 * so both years are required. This checks the proof, not the figures themselves.
 */
function checkLegalBasis(input, taxYear, rules) {
  if (input.confidenceInputs?.webVerified === false) {
    return {
      verdict: "UNVERIFIED",
      checkedOn: null,
      acts: [],
      pendingActs: [],
    };
  }
  const basis = input.legalBasis;
  if (!basis || typeof basis !== "object" || !Array.isArray(basis.acts)) {
    throw new Error(
      'Missing "legalBasis". Check the finance and social security acts for taxYear and taxYear + 1 on official sources first (see --help).',
    );
  }
  const checkedOn = parseDay(basis.checkedOn, "legalBasis.checkedOn");
  const ageDays = (Date.now() - checkedOn) / 86400000;
  // One day of tolerance: the local date can be ahead of UTC.
  if (ageDays < -1) throw new Error("legalBasis.checkedOn is in the future.");
  if (ageDays > MAX_CHECK_AGE_DAYS + 1) {
    throw new Error(
      `legalBasis.checkedOn is older than ${MAX_CHECK_AGE_DAYS} days: check the law again.`,
    );
  }

  const acts = [];
  for (const year of [taxYear, taxYear + 1]) {
    for (const act of ["LF", "LFSS"]) {
      const label = `${act} ${year}`;
      const matches = basis.acts.filter(
        (a) => a?.act === act && a?.year === year,
      );
      if (matches.length !== 1) {
        throw new Error(
          `legalBasis.acts must contain exactly one entry for ${label}.`,
        );
      }
      const { status, publishedOn = null, url = null } = matches[0];
      if (!ACT_STATUSES.includes(status)) {
        throw new Error(
          `${label}: status must be one of ${ACT_STATUSES.join(", ")}.`,
        );
      }
      if (status === "in_force") {
        requireOfficialUrl(url, label, ["legifrance.gouv.fr"]);
        if (parseDay(publishedOn, `${label} publishedOn`) > checkedOn) {
          throw new Error(`${label}: publishedOn is after checkedOn.`);
        }
      } else if (status !== "not_tabled" || url) {
        requireOfficialUrl(url, label);
      }
      acts.push({ act, year, status, publishedOn, url });
    }
  }

  for (const [key, value] of Object.entries(rules)) {
    if (value === null || value === undefined) continue;
    requireOfficialUrl(basis.ruleSources?.[key], `verifiedRules.${key}`);
  }

  const pendingActs = acts
    .filter((a) => a.status !== "in_force")
    .map((a) => `${a.act} ${a.year} (${a.status})`);
  return {
    verdict: pendingActs.length > 0 ? "PROVISIONAL" : "ENACTED_LAW_CHECKED",
    checkedOn: basis.checkedOn,
    acts,
    pendingActs,
  };
}

/**
 * Standard French private real-estate capital-gains holding allowances
 * (CGI art. 150 VC): IR exempt after 22 full years, social levies exempt after 30 full years.
 */
function holdingAllowances(fullYears) {
  const years = Math.floor(fullYears);
  if (years <= 5) return { irAllowance: 0, socialAllowance: 0 };

  const ir = years >= 22 ? 1 : (years - 5) * 0.06;

  let social = 0;
  if (years >= 30) {
    social = 1;
  } else if (years <= 21) {
    social = (years - 5) * 0.0165;
  } else if (years === 22) {
    social = 16 * 0.0165 + 0.016;
  } else {
    social = 16 * 0.0165 + 0.016 + (years - 22) * 0.09;
  }

  return {
    irAllowance: Math.min(1, round2(ir * 10000) / 10000),
    socialAllowance: Math.min(1, round2(social * 10000) / 10000),
  };
}

/**
 * Applies CGI art. 39 C for one fiscal year:
 * depreciation can never create or deepen a BIC deficit.
 */
function applyCgiArt39C(
  annualReceipts,
  expenses,
  buildingAmort,
  worksAmort,
  furnitureAmort,
  amortizationAnnualCap,
) {
  let rawTotal = buildingAmort + worksAmort + furnitureAmort;
  let capApplied = false;
  let scale = 1;
  if (amortizationAnnualCap !== null && rawTotal > amortizationAnnualCap) {
    scale = amortizationAnnualCap / rawTotal;
    rawTotal = amortizationAnnualCap;
    capApplied = true;
  }

  const allowedImmovable = (buildingAmort + worksAmort) * scale;
  const allowedFurniture = furnitureAmort * scale;
  const preAmortResult = annualReceipts - expenses;

  if (preAmortResult <= 0) {
    return {
      preAmortResult,
      capApplied,
      totalAllowed: rawTotal,
      amortizationDeducted: 0,
      immovableAmortDeducted: 0,
      furnitureAmortDeducted: 0,
      amortizationDeferred: rawTotal,
      bicDeficit: Math.abs(preAmortResult),
      taxableBase: 0,
    };
  }

  const deducted = Math.min(preAmortResult, rawTotal);
  const ratio = rawTotal > 0 ? deducted / rawTotal : 0;
  return {
    preAmortResult,
    capApplied,
    totalAllowed: rawTotal,
    amortizationDeducted: deducted,
    immovableAmortDeducted: allowedImmovable * ratio,
    furnitureAmortDeducted: allowedFurniture * ratio,
    amortizationDeferred: rawTotal - deducted,
    bicDeficit: 0,
    taxableBase: preAmortResult - deducted,
  };
}

function computeConfidence(input, status, legalStatus) {
  const ci = input.confidenceInputs || {};
  const webVerified = legalStatus.verdict !== "UNVERIFIED";
  const hasDraftLaw =
    Boolean(ci.hasDraftLaw) || legalStatus.pendingActs.length > 0;
  const missing = Array.isArray(ci.missingMaterialInputs)
    ? [...ci.missingMaterialInputs]
    : [];
  const assumptions = Array.isArray(ci.unverifiedAssumptions)
    ? [...ci.unverifiedAssumptions]
    : [];

  if (
    status === "UNKNOWN_LMP_CHECK_OTHER_INCOME" &&
    !missing.includes("otherHouseholdEarnedIncome")
  ) {
    missing.push("otherHouseholdEarnedIncome");
  }
  if (input.landShare === undefined && !assumptions.includes("landShare")) {
    assumptions.push("defaultLandShare15Pct");
  }

  const deductions = [];
  let score = 100;
  let cap = 100;

  if (!webVerified) {
    score -= 25;
    cap = Math.min(cap, 60);
    deductions.push({
      points: -25,
      reason: "Offline mode: volatile tax rules not verified live",
    });
  }
  if (status === "UNKNOWN_LMP_CHECK_OTHER_INCOME") {
    cap = Math.min(cap, 60);
  }
  if (hasDraftLaw) {
    score -= 10;
    deductions.push({
      points: -10,
      reason:
        "A finance or social security act that may affect this tax year is not in force yet",
    });
  }
  for (const m of missing) {
    score -= 10;
    deductions.push({ points: -10, reason: `Missing material input: ${m}` });
  }
  for (const a of assumptions) {
    score -= 5;
    deductions.push({ points: -5, reason: `Unverified assumption: ${a}` });
  }

  const finalScore = Math.max(0, Math.min(score, cap));
  return {
    score: finalScore,
    capApplied: finalScore < score ? cap : null,
    deductions,
  };
}

function simulate(input) {
  const taxYear = reqNum(input, "taxYear");
  const annualReceipts = reqNum(input, "annualReceipts");
  const deductibleExpenses = reqNum(input, "deductibleExpenses");
  const tmi = reqNum(input, "tmi");

  const rules = input.verifiedRules;
  if (!rules || typeof rules !== "object") {
    throw new Error(
      'Missing "verifiedRules" object. Verify official French tax parameters for taxYear before simulating.',
    );
  }

  const legalStatus = checkLegalBasis(input, taxYear, rules);
  if (typeof rules.amortizationCarryforwardAllowed !== "boolean") {
    throw new Error(
      'Missing boolean "amortizationCarryforwardAllowed": verify the CGI art. 39 C carryforward rule for taxYear.',
    );
  }
  const carryforwardAllowed = rules.amortizationCarryforwardAllowed;

  const microBicCeiling = reqNum(rules, "microBicCeiling");
  const microBicAllowanceRate = reqNum(rules, "microBicAllowanceRate");
  const microBicMinAllowance = optNum(rules, "microBicMinAllowance", 0);
  const socialContribRate = reqNum(rules, "socialContribRate");
  const lmpReceiptThreshold = reqNum(rules, "lmpReceiptThreshold");
  const ssiEstimatedRate =
    rules.ssiEstimatedRate !== undefined && rules.ssiEstimatedRate !== null
      ? reqNum(rules, "ssiEstimatedRate")
      : null;
  const amortizationAnnualCap =
    rules.amortizationAnnualCap !== undefined &&
    rules.amortizationAnnualCap !== null
      ? reqNum(rules, "amortizationAnnualCap")
      : null;
  const amortizationMaxRate =
    rules.amortizationMaxRate !== undefined &&
    rules.amortizationMaxRate !== null
      ? reqNum(rules, "amortizationMaxRate")
      : null;

  const rentalCategory = input.rentalCategory || "long_term";
  const isShortTermTourist =
    rentalCategory === "classified_tourist" ||
    rentalCategory === "unclassified_tourist";
  const isCreationYear = Boolean(input.isCreationYear);
  const monthsActive = optNum(input, "monthsActiveInYear", 12);
  if (monthsActive <= 0 || monthsActive > 12) {
    throw new Error("monthsActiveInYear must be between 1 and 12.");
  }

  // 1. LMNP vs LMP status & URSSAF/SSI qualification (with prorata temporis in creation year)
  const annualizedReceiptsForLmp =
    isCreationYear && monthsActive < 12
      ? annualReceipts * (12 / monthsActive)
      : annualReceipts;
  const hasOtherEarnedIncome =
    input.otherHouseholdEarnedIncome !== undefined &&
    input.otherHouseholdEarnedIncome !== null;
  const otherEarnedIncome = hasOtherEarnedIncome
    ? reqNum(input, "otherHouseholdEarnedIncome")
    : null;
  const exceedsReceiptThreshold =
    annualizedReceiptsForLmp > lmpReceiptThreshold;

  let exceedsOtherEarnedIncome = null;
  let status = "LMNP";
  if (exceedsReceiptThreshold) {
    if (!hasOtherEarnedIncome) {
      status = "UNKNOWN_LMP_CHECK_OTHER_INCOME";
    } else {
      exceedsOtherEarnedIncome = annualizedReceiptsForLmp > otherEarnedIncome;
      status = exceedsOtherEarnedIncome ? "LMP" : "LMNP";
    }
  } else if (hasOtherEarnedIncome) {
    exceedsOtherEarnedIncome = annualizedReceiptsForLmp > otherEarnedIncome;
  }

  const shortTermUrssafThreshold =
    rules.shortTermUrssafThreshold !== undefined &&
    rules.shortTermUrssafThreshold !== null
      ? reqNum(rules, "shortTermUrssafThreshold")
      : lmpReceiptThreshold;
  const urssafSsiTriggered =
    status === "LMP" ||
    (isShortTermTourist && annualReceipts > shortTermUrssafThreshold);
  const effectiveSocialRate =
    urssafSsiTriggered && ssiEstimatedRate !== null
      ? ssiEstimatedRate
      : socialContribRate;

  // 2. CFE liability check
  const cfeExemptionCeiling =
    rules.cfeExemptionReceiptCeiling !== undefined &&
    rules.cfeExemptionReceiptCeiling !== null
      ? reqNum(rules, "cfeExemptionReceiptCeiling")
      : null;
  const isPartOfPrimaryResidence = Boolean(input.isPartOfPrimaryResidence);
  let cfeStatus = "VERIFY_CFE_CEILING";
  if (isCreationYear) {
    cfeStatus = "EXEMPT_CREATION_YEAR_FILE_1447_C_SD";
  } else if (
    cfeExemptionCeiling !== null &&
    annualReceipts <= cfeExemptionCeiling
  ) {
    cfeStatus = "EXEMPT_LOW_RECEIPTS";
  } else if (isPartOfPrimaryResidence) {
    cfeStatus = "POSSIBLE_EXEMPTION_PRIMARY_RESIDENCE";
  } else if (cfeExemptionCeiling !== null) {
    cfeStatus = "LIABLE";
  }

  // 3. Micro-BIC calculation
  const accountingFees = optNum(input, "accountingFees", 0);
  const expensesWithoutAccounting = Math.max(
    0,
    deductibleExpenses - accountingFees,
  );
  const microEligible = annualReceipts <= microBicCeiling;
  const microAllowanceAmount = Math.min(
    annualReceipts,
    Math.max(annualReceipts * microBicAllowanceRate, microBicMinAllowance),
  );
  const microTaxableBase = Math.max(0, annualReceipts - microAllowanceAmount);
  const microIr = microTaxableBase * tmi;
  const microSocial = microTaxableBase * effectiveSocialRate;
  const microTotalTax = microIr + microSocial;
  const microNetCashflow =
    annualReceipts - expensesWithoutAccounting - microTotalTax;

  // 4. Régime Réel calculation (CGI art. 39 C & CGI ann. III art. 38 quinquies)
  const fallbackPrice = optNum(input, "propertyPrice", 0);
  const depreciationPropertyBase = optNum(
    input,
    "depreciationPropertyBase",
    fallbackPrice,
  );
  const originalAcquisitionPrice = optNum(
    input,
    "originalAcquisitionPrice",
    fallbackPrice,
  );
  const priorHoldingYears = optNum(input, "priorHoldingYears", 0);

  const landShare = optNum(input, "landShare", 0.15);
  const acquisitionFees = optNum(input, "acquisitionFees", 0);
  const acquisitionFeesMode =
    input.acquisitionFeesMode ||
    (input.capitalizeAcquisitionFees === false
      ? "expense_year1"
      : "capitalize");
  const capitalizeFees = acquisitionFeesMode === "capitalize";
  const buildingYears = optNum(input, "buildingAmortizationYears", 30);
  const furnitureValue = optNum(input, "furnitureValue", 0);
  const furnitureYears = optNum(input, "furnitureAmortizationYears", 7);
  const worksValue = optNum(input, "worksValue", 0);
  const worksYears = optNum(input, "worksAmortizationYears", 10);

  const depreciableBuildingBase =
    depreciationPropertyBase * (1 - landShare) +
    (capitalizeFees ? acquisitionFees : 0);

  let buildingAnnualAmort =
    buildingYears > 0 ? depreciableBuildingBase / buildingYears : 0;
  if (amortizationMaxRate !== null) {
    buildingAnnualAmort = Math.min(
      buildingAnnualAmort,
      depreciableBuildingBase * amortizationMaxRate,
    );
  }
  const furnitureAnnualAmort =
    furnitureYears > 0 ? furnitureValue / furnitureYears : 0;
  const worksAnnualAmort = worksYears > 0 ? worksValue / worksYears : 0;

  const steadyState = applyCgiArt39C(
    annualReceipts,
    deductibleExpenses,
    buildingAnnualAmort,
    worksAnnualAmort,
    furnitureAnnualAmort,
    amortizationAnnualCap,
  );

  const reelIr = steadyState.taxableBase * tmi;
  const reelSocial = steadyState.taxableBase * effectiveSocialRate;
  const reelTotalTax = reelIr + reelSocial;
  const reelNetCashflow = annualReceipts - deductibleExpenses - reelTotalTax;

  const annualTaxSavingsReelVsMicro = microTotalTax - reelTotalTax;
  const annualNetCashflowGainReelVsMicro = reelNetCashflow - microNetCashflow;

  let year1ExpenseAcquisitionFees = null;
  if (!capitalizeFees && acquisitionFees > 0) {
    const y1 = applyCgiArt39C(
      annualReceipts,
      deductibleExpenses + acquisitionFees,
      buildingAnnualAmort,
      worksAnnualAmort,
      furnitureAnnualAmort,
      amortizationAnnualCap,
    );
    const y1Tax = y1.taxableBase * (tmi + effectiveSocialRate);
    year1ExpenseAcquisitionFees = {
      acquisitionFeesExpensed: round2(acquisitionFees),
      bicDeficitGenerated: round2(y1.bicDeficit),
      amortizationDeferredYear1: round2(
        carryforwardAllowed ? y1.amortizationDeferred : 0,
      ),
      taxableBaseYear1: round2(y1.taxableBase),
      totalTaxYear1: round2(y1Tax),
      estimatedDeficitTaxShieldAtCurrentRates: round2(
        y1.bicDeficit * (tmi + effectiveSocialRate),
      ),
    };
  }

  const confidence = computeConfidence(input, status, legalStatus);

  const result = {
    taxYear,
    legalStatus,
    rentalCategory,
    status,
    confidence,
    statusChecks: {
      annualReceipts: round2(annualReceipts),
      annualizedReceiptsForLmp: round2(annualizedReceiptsForLmp),
      lmpReceiptThreshold: round2(lmpReceiptThreshold),
      exceedsReceiptThreshold,
      otherHouseholdEarnedIncome:
        otherEarnedIncome !== null ? round2(otherEarnedIncome) : null,
      exceedsOtherEarnedIncome,
      urssafSsiTriggered,
      socialRegime: urssafSsiTriggered ? "URSSAF_SSI" : "PRELEVEMENTS_SOCIAUX",
      effectiveSocialRateUsed: effectiveSocialRate,
      deficitOffsetRule:
        status === "LMP"
          ? "LMP_GENERAL_INCOME"
          : status === "LMNP"
            ? "LMNP_BIC_ONLY_10_YEARS"
            : "PENDING_LMP_QUALIFICATION",
      ssiWarning: urssafSsiTriggered
        ? "URSSAF/SSI social contributions triggered (LMP or short-term receipts above threshold); verify exact SSI rate and minimum flat contributions."
        : status === "UNKNOWN_LMP_CHECK_OTHER_INCOME"
          ? "Receipts exceed LMP threshold, but otherHouseholdEarnedIncome was not provided: ask the user before concluding LMNP vs LMP."
          : null,
    },
    cfe: {
      status: cfeStatus,
      isCreationYear,
      form1447CSdRequired: isCreationYear,
      exemptionReceiptCeilingChecked: cfeExemptionCeiling,
    },
    microBic: {
      eligible: microEligible,
      ceiling: round2(microBicCeiling),
      allowanceRate: microBicAllowanceRate,
      allowanceAmount: round2(microAllowanceAmount),
      taxableBase: round2(microTaxableBase),
      incomeTax: round2(microIr),
      socialContributions: round2(microSocial),
      totalTax: round2(microTotalTax),
      netCashflowAfterTax: round2(microNetCashflow),
    },
    regimeReel: {
      acquisitionFeesMode,
      accountingFeesIncluded: round2(accountingFees),
      preAmortResult: round2(steadyState.preAmortResult),
      depreciationPropertyBaseUsed: round2(depreciationPropertyBase),
      depreciableBuildingBase: round2(depreciableBuildingBase),
      landShareAssumed: landShare,
      annualAmortizationBreakdown: {
        building: round2(buildingAnnualAmort),
        furniture: round2(furnitureAnnualAmort),
        works: round2(worksAnnualAmort),
        totalAllowed: round2(steadyState.totalAllowed),
        statutoryCapApplied: steadyState.capApplied,
      },
      cgiArt39C: {
        amortizationDeducted: round2(steadyState.amortizationDeducted),
        immovableAmortDeducted: round2(steadyState.immovableAmortDeducted),
        furnitureAmortDeducted: round2(steadyState.furnitureAmortDeducted),
        amortizationCarriedForward: round2(
          carryforwardAllowed ? steadyState.amortizationDeferred : 0,
        ),
        amortizationLost: round2(
          carryforwardAllowed ? 0 : steadyState.amortizationDeferred,
        ),
        bicDeficitFromExpensesOnly: round2(steadyState.bicDeficit),
      },
      taxableBase: round2(steadyState.taxableBase),
      incomeTax: round2(reelIr),
      socialContributions: round2(reelSocial),
      totalTax: round2(reelTotalTax),
      netCashflowAfterTax: round2(reelNetCashflow),
      year1ExpenseAcquisitionFees,
    },
    comparison: {
      recommendedRegimeAnnualCashflow: !microEligible
        ? "REGIME_REEL_MANDATORY"
        : annualNetCashflowGainReelVsMicro > 0
          ? "REGIME_REEL"
          : annualNetCashflowGainReelVsMicro < 0
            ? "MICRO_BIC"
            : "TIE",
      annualTaxSavingsReelVsMicro: round2(annualTaxSavingsReelVsMicro),
      annualNetCashflowGainReelVsMicro: round2(
        annualNetCashflowGainReelVsMicro,
      ),
    },
  };

  // 5. Optional Unfurnished (Revenus Fonciers) comparison
  if (
    rules.microFoncierCeiling !== undefined &&
    rules.microFoncierAllowanceRate !== undefined
  ) {
    const mfCeiling = reqNum(rules, "microFoncierCeiling");
    const mfAllowance = reqNum(rules, "microFoncierAllowanceRate");
    const deficitGeneralCap = optNum(rules, "unfurnishedDeficitGeneralCap", 0);
    const mfEligible = annualReceipts <= mfCeiling;
    const mfBase = Math.max(0, annualReceipts * (1 - mfAllowance));
    const mfTax = mfBase * (tmi + socialContribRate);
    const rfNet = annualReceipts - expensesWithoutAccounting;
    const rfBase = Math.max(0, rfNet);
    const rfTax = rfBase * (tmi + socialContribRate);
    const rfDeficit = rfNet < 0 ? Math.abs(rfNet) : 0;
    const deficitAgainstGeneralIncome =
      deficitGeneralCap > 0 ? Math.min(rfDeficit, deficitGeneralCap) : 0;
    result.unfurnishedComparison = {
      microFoncier: {
        eligible: mfEligible,
        ceiling: round2(mfCeiling),
        taxableBase: round2(mfBase),
        totalTax: round2(mfTax),
      },
      reelFoncier: {
        taxableBase: round2(rfBase),
        totalTax: round2(rfTax),
        foncierDeficit: round2(rfDeficit),
        deficitOffsetAgainstGeneralIncome: round2(deficitAgainstGeneralIncome),
        deficitCarryforward10Years: round2(
          rfDeficit - deficitAgainstGeneralIncome,
        ),
      },
    };
  }

  // 6. Optional Multi-Year Projection & Resale Capital-Gains impact (CGI art. 150 VB III / 150 VC)
  if (input.resale && typeof input.resale === "object") {
    const rentalProjectionYears = reqNum(input.resale, "holdingYears");
    const totalHoldingYearsAtSale = priorHoldingYears + rentalProjectionYears;
    const salePrice = reqNum(input.resale, "estimatedSalePrice");
    const cgIrRate = reqNum(rules, "capitalGainIrRate");
    const cgSocialRate = reqNum(rules, "capitalGainSocialRate");
    const acqForfaitRate = optNum(
      rules,
      "capitalGainAcquisitionForfaitRate",
      0.075,
    );
    const worksForfaitRate = optNum(rules, "capitalGainWorksForfaitRate", 0.15);
    const reintegrate =
      Boolean(rules.reintegrateAmortizationInCapitalGain) &&
      !Boolean(rules.reintegrationExemptResidence);
    const surtaxThreshold =
      rules.capitalGainSurtaxThreshold !== undefined &&
      rules.capitalGainSurtaxThreshold !== null
        ? reqNum(rules, "capitalGainSurtaxThreshold")
        : null;

    let cumulativeReelTax = 0;
    let cumulativeImmovableAmort = 0;
    let deficitCarryforward = 0;
    let deferredImmovablePool = 0;
    let deferredFurniturePool = 0;

    for (let y = 1; y <= rentalProjectionYears; y++) {
      const yExpenses =
        deductibleExpenses + (!capitalizeFees && y === 1 ? acquisitionFees : 0);
      const yBuilding = y <= buildingYears ? buildingAnnualAmort : 0;
      const yWorks = y <= worksYears ? worksAnnualAmort : 0;
      const yFurniture = y <= furnitureYears ? furnitureAnnualAmort : 0;

      const step = applyCgiArt39C(
        annualReceipts,
        yExpenses,
        yBuilding,
        yWorks,
        yFurniture,
        amortizationAnnualCap,
      );

      let yTaxable = step.taxableBase;
      if (step.bicDeficit > 0) {
        deficitCarryforward += step.bicDeficit;
      } else if (deficitCarryforward > 0 && yTaxable > 0) {
        const usedDeficit = Math.min(deficitCarryforward, yTaxable);
        deficitCarryforward -= usedDeficit;
        yTaxable -= usedDeficit;
      }

      if (step.amortizationDeferred > 0 && carryforwardAllowed) {
        const totalY = yBuilding + yWorks + yFurniture;
        const immShare = totalY > 0 ? (yBuilding + yWorks) / totalY : 0;
        deferredImmovablePool += step.amortizationDeferred * immShare;
        deferredFurniturePool += step.amortizationDeferred * (1 - immShare);
      } else if (
        deferredImmovablePool + deferredFurniturePool > 0 &&
        yTaxable > 0
      ) {
        const totalPool = deferredImmovablePool + deferredFurniturePool;
        const usedDeferred = Math.min(totalPool, yTaxable);
        const immPoolShare = deferredImmovablePool / totalPool;
        const usedImm = usedDeferred * immPoolShare;
        deferredImmovablePool -= usedImm;
        deferredFurniturePool -= usedDeferred - usedImm;
        yTaxable -= usedDeferred;
        cumulativeImmovableAmort += usedImm;
      }

      cumulativeImmovableAmort += step.immovableAmortDeducted;
      cumulativeReelTax += yTaxable * (tmi + effectiveSocialRate);
    }

    const cumulativeMicroTax = microTotalTax * rentalProjectionYears;
    const cumulativeTaxSavings = cumulativeMicroTax - cumulativeReelTax;
    const cumulativeAccountingExtraCost =
      accountingFees * rentalProjectionYears;

    const immovableAmortForReint =
      input.resale.cumulativeImmovableAmortizationDeducted !== undefined
        ? reqNum(input.resale, "cumulativeImmovableAmortizationDeducted")
        : Math.min(
            cumulativeImmovableAmort,
            depreciableBuildingBase + worksValue,
          );

    // Capital-gains acquisition cost (CGI art. 150 VB): original deed price + max(actual fees, 7.5% forfait) + max(actual works, 15% forfait if owned > 5 yrs)
    const useAcqForfait = input.resale.useStandardAcquisitionForfait !== false;
    const actualDeedFees = optNum(
      input.resale,
      "originalActualAcquisitionFees",
      acquisitionFees,
    );
    const cgAcquisitionFeesMarkup = useAcqForfait
      ? Math.max(actualDeedFees, originalAcquisitionPrice * acqForfaitRate)
      : actualDeedFees;

    const useWorksForfait =
      input.resale.useStandardWorksForfait !== false &&
      totalHoldingYearsAtSale > 5;
    const cgWorksMarkup = useWorksForfait
      ? Math.max(worksValue, originalAcquisitionPrice * worksForfaitRate)
      : worksValue;

    const baseAcquisitionCost =
      originalAcquisitionPrice + cgAcquisitionFeesMarkup + cgWorksMarkup;
    const { irAllowance, socialAllowance } = holdingAllowances(
      totalHoldingYearsAtSale,
    );

    const rawGainNoReint = Math.max(0, salePrice - baseAcquisitionCost);
    const netIrGainNoReint = rawGainNoReint * (1 - irAllowance);
    const cgTaxNoReint =
      netIrGainNoReint * cgIrRate +
      rawGainNoReint * (1 - socialAllowance) * cgSocialRate;

    const adjustedAcqCost = reintegrate
      ? Math.max(0, baseAcquisitionCost - immovableAmortForReint)
      : baseAcquisitionCost;
    const rawGainWithReint = Math.max(0, salePrice - adjustedAcqCost);
    const netIrGainWithReint = rawGainWithReint * (1 - irAllowance);
    const cgTaxWithReint =
      netIrGainWithReint * cgIrRate +
      rawGainWithReint * (1 - socialAllowance) * cgSocialRate;

    const extraCapitalGainTax = cgTaxWithReint - cgTaxNoReint;
    const netMultiYearCashflowAdvantage =
      cumulativeTaxSavings -
      cumulativeAccountingExtraCost -
      extraCapitalGainTax;

    result.resaleImpact = {
      projectionAssumption: `Applies the ${taxYear} rules to every projected year; later laws can change them.`,
      rentalProjectionYears,
      priorHoldingYears,
      totalHoldingYearsAtSale,
      originalAcquisitionPriceUsed: round2(originalAcquisitionPrice),
      capitalGainAcquisitionFeesMarkup: round2(cgAcquisitionFeesMarkup),
      capitalGainWorksMarkup: round2(cgWorksMarkup),
      correctedAcquisitionCostBeforeReintegration: round2(baseAcquisitionCost),
      reintegrateAmortizationApplied: reintegrate,
      cumulativeImmovableAmortizationReintegrated: round2(
        immovableAmortForReint,
      ),
      holdingAllowances: { irAllowance, socialAllowance },
      capitalGainTaxMicroBic: round2(cgTaxNoReint),
      capitalGainTaxRegimeReel: round2(cgTaxWithReint),
      extraCapitalGainTaxFromReintegration: round2(extraCapitalGainTax),
      surtaxTriggered:
        surtaxThreshold !== null ? netIrGainWithReint > surtaxThreshold : null,
      netIrTaxableGainRegimeReel: round2(netIrGainWithReint),
      cumulativeTaxSavingsReelVsMicro: round2(cumulativeTaxSavings),
      cumulativeExtraAccountingCost: round2(cumulativeAccountingExtraCost),
      netMultiYearAdvantageReelVsMicro: round2(netMultiYearCashflowAdvantage),
      recommendedRegimeOverHorizon: !microEligible
        ? "REGIME_REEL_MANDATORY"
        : netMultiYearCashflowAdvantage > 0
          ? "REGIME_REEL"
          : netMultiYearCashflowAdvantage < 0
            ? "MICRO_BIC"
            : "TIE",
      note:
        status === "LMP"
          ? "LMP uses the professional capital-gains regime (CGI art. 151 septies), not the private individual regime modeled here."
          : "Uses originalAcquisitionPrice (+ 7.5% / 15% statutory markups when eligible) and totalHoldingYearsAtSale (priorHoldingYears + holdingYears), reintegrating deducted immovable depreciation only.",
    };
  }

  return result;
}

try {
  const input = readInput();
  const output = simulate(input);
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
} catch (err) {
  process.stderr.write(`ERROR: ${err.message}\n`);
  process.exit(1);
}
