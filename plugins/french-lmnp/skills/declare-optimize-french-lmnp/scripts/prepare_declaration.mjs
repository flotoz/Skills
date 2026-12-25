#!/usr/bin/env node
/**
 * Prepares the figures of an LMNP or LMP return: forms, boxes and amounts.
 * Box numbers come from ../rules/forms/<income year>.json, read on the official
 * forms of that year. It files nothing and computes no tax.
 */
import {
  CATEGORIES,
  OWNERSHIPS,
  fullYears,
  isMissing,
  optNum,
  parseDay,
  readInput,
  reqEnum,
  reqNum,
  round2,
  runMain,
  yearOf,
} from "./common.mjs";
import { loadForms, loadSales, loadYear, saleRules } from "./rules.mjs";

const HELP = `Usage:
  node prepare_declaration.mjs --file input.json | --json '<json>' | < input.json
  Option: --rules-dir <folder> (default: the bundled ../rules)

One activity = one business (one SIRET, one 2031). All amounts are those of the
whole activity; "split" gives each declarant's share.

{
  "taxYear": 2025,                      income year, not the filing year
  "status": "LMNP" | "LMP",             of that year, from simulate_lmnp.mjs
  "activities": [{
    "regime": "micro" | "reel",
    "ownership": "sole" | "spouses_indivision" | "indivision",
    "split": [{ "declarant": "1" | "2" | "dependent", "share": 1 }],
        shares of the tax household only (0.5 when a brother owns the other half)
    "receipts": [{ "category", "amount" }],      gross, tenant charges included
        category: ${CATEGORIES.join(" | ")}
        classified_tourist, 2023, micro: add "zoneAllowance": true when the
        special allowance applies (allowanceRate of the simulator)
    "socialContributions": true | false,         URSSAF/SSI contributions apply
        (required for LMNP with tourist rentals or guest rooms; always true for LMP)
    "ceased": true, "exerciseMonths": 7          optional; months only below 12, not for a seasonal rental
    "reel": {                                    réel only
      "propertyCharges",        upkeep, insurance, agency, condo, expensed purchase fees
      "taxes",                  property tax, CFE
      "interest",               loan interest and loan insurance
      "activityCharges",        accountant, domiciliation: not tied to the property
      "ownerSocialContributions"  optional: URSSAF/SSI contributions paid by the owner
      "depreciation",           booked for the year
      "deferredDepreciation",   stock carried from the past years (0 if none)
      "deferredDepreciationUsed"  optional: default is what brings the profit to zero
                                after past LMNP deficits
      "approvedManagementBody"  true | false, 2020 to 2022 only
    },
    "sale": {                                    LMP only: a property sold in the year
      "saleDate", "acquisitionDate",             only a year known: any day, unless held about two years
      "netSalePrice", "landSalePrice",           land part of the net price
      "landCost", "buildingCost",
      "depreciationDeducted",   deducted for tax, deemed depreciation of micro years included
      "professionalYears",      years as LMP, added up
      "averageReceiptsBeforeVat"  of the two calendar years before the sale
    }
  }],
  "priorLmnpDeficits": [{ "year", "amount" }],   household, not used yet ([] if none)
  "privateGain": 0              LMNP sale: net taxable gain on the notary's 2048-IMM
}
`;

const DECLARANTS = ["1", "2", "dependent"];
const SOCIAL_QUESTION = [
  "classified_tourist",
  "unclassified_tourist",
  "chambre_hotes",
];
const LINE_OF_CATEGORY = {
  classified_tourist: "classified",
  chambre_hotes: "classified",
  unclassified_tourist: "unclassified",
  long_term: "other",
  managed_residence: "other",
};

/** Words of the official form, to find the line when the number is not known. */
const LABELS = {
  months: "Durée de l'exercice : nombre de mois si inférieur à 12",
  ceased: "Cession ou cessation d'activité (à cocher)",
  classified: "Micro BIC : chambres d'hôtes et meublés de tourisme classés",
  classifiedZone: "Micro BIC : meublés de tourisme classés, abattement majoré",
  unclassified: "Micro BIC : meublés de tourisme non classés",
  other: "Micro BIC : autres locations meublées",
  receipts: "Micro BIC : prestations de services et locations meublées",
  profit: "Régime réel : revenus imposables",
  deficit: "Régime réel : déficits",
  shortTermGain: "Plus-values nettes à court terme",
  shortTermLoss: "Moins-values nettes à court terme",
  longTermGain: "Plus-values nettes à long terme",
  longTermLoss: "Moins-values nettes à long terme",
  shortTermGainIncluded: "dont plus-values à court terme",
  shortTermLossIncluded: "dont moins-values à court terme",
};
const labelOf = (meaning) => {
  const [status, group] = meaning.split(".");
  return [
    status === "lmp"
      ? "BIC professionnels"
      : "Locations meublées non professionnelles",
    LABELS[meaning.split(".").at(-1)],
    ...(group.endsWith("Social")
      ? ["soumis aux cotisations sociales (organismes de sécurité sociale)"]
      : []),
  ].join(" – ");
};

function reqBool(obj, key) {
  if (typeof obj?.[key] !== "boolean")
    throw new Error(`"${key}" must be true or false (see --help).`);
  return obj[key];
}

function reqList(obj, key) {
  if (!Array.isArray(obj?.[key]))
    throw new Error(`Missing list "${key}" (see --help).`);
  return obj[key];
}

function readActivity(raw, status, taxYear) {
  const regime = reqEnum(raw, "regime", ["micro", "reel"]);
  const ownership = reqEnum(raw, "ownership", OWNERSHIPS);
  if (regime === "micro" && ownership === "indivision")
    throw new Error(
      "A home owned in indivision is excluded from micro-BIC (CGI art. 50-0, 2; BOI-BIC-DECLA-10-10-20, § 80): prepare a réel return.",
    );
  const split = reqList(raw, "split").map((s) => ({
    declarant: reqEnum(s, "declarant", DECLARANTS),
    share: reqNum(s, "share", { max: 1 }),
  }));
  const sum = split.reduce((total, s) => total + s.share, 0);
  if (
    split.length === 0 ||
    sum > 1.001 ||
    new Set(split.map((s) => s.declarant)).size < split.length
  )
    throw new Error(
      '"split" must list each declarant once, with shares of 1 in total at most.',
    );
  if (ownership === "sole" && (split.length > 1 || sum < 0.999))
    throw new Error('"sole" ownership means one declarant with a share of 1.');
  const receipts = reqList(raw, "receipts").map((r) => ({
    category: reqEnum(r, "category", CATEGORIES),
    amount: reqNum(r, "amount"),
    zone: r.zoneAllowance === true,
  }));
  if (receipts.length === 0) throw new Error('"receipts" is empty.');
  const mustAsk =
    status === "LMNP" &&
    receipts.some((r) => SOCIAL_QUESTION.includes(r.category));
  const social =
    status === "LMP" ||
    (mustAsk || !isMissing(raw.socialContributions)
      ? reqBool(raw, "socialContributions")
      : false);
  if (!isMissing(raw.sale) && status !== "LMP")
    throw new Error(
      '"sale" is for LMP. An LMNP sale is a private gain declared by the notary: use "privateGain".',
    );
  const months = optNum(raw, "exerciseMonths", null, { min: 1 });
  if (months !== null && months > 12)
    throw new Error('"exerciseMonths" must be between 1 and 12.');
  const activity = {
    regime,
    ownership,
    split,
    receipts,
    social,
    ceased: raw.ceased === true,
    months,
    total: receipts.reduce((s, r) => s + r.amount, 0),
    sale: isMissing(raw.sale) ? null : readSale(raw.sale, taxYear),
  };
  if (regime === "reel") {
    const amounts = (key) => reqNum(raw.reel, key, { label: `reel.${key}` });
    activity.reel = {
      propertyCharges: amounts("propertyCharges"),
      taxes: amounts("taxes"),
      interest: amounts("interest"),
      activityCharges: amounts("activityCharges"),
      ownerContributions: optNum(raw.reel, "ownerSocialContributions"),
      depreciation: amounts("depreciation"),
      stock: amounts("deferredDepreciation"),
      stockUsed: optNum(raw.reel, "deferredDepreciationUsed", null),
    };
    activity.body =
      taxYear <= 2022 ? reqBool(raw.reel, "approvedManagementBody") : true;
  }
  return activity;
}

function readSale(raw, taxYear) {
  const day = (key) => parseDay(raw[key], `sale.${key}`);
  const amount = (key) => reqNum(raw, key, { label: `sale.${key}` });
  const sale = {
    date: day("saleDate"),
    dateText: raw.saleDate,
    acquired: day("acquisitionDate"),
    price: amount("netSalePrice"),
    landPrice: amount("landSalePrice"),
    landCost: amount("landCost"),
    buildingCost: amount("buildingCost"),
    deducted: amount("depreciationDeducted"),
    years: amount("professionalYears"),
    average: amount("averageReceiptsBeforeVat"),
  };
  if (yearOf(sale.date) !== taxYear || sale.date <= sale.acquired)
    throw new Error(
      "sale.saleDate must be in taxYear and after acquisitionDate.",
    );
  if (sale.landPrice > sale.price || sale.deducted > sale.buildingCost)
    throw new Error(
      "sale: the land price cannot exceed the price, nor the depreciation the cost of the building.",
    );
  return sale;
}

/** Professional gain: CGI art. 39 duodecies, then the exemption of 151 septies. */
function professionalGain(sale) {
  const rule = saleRules(loadSales(), sale.dateText).professionalGainExemption;
  const { fullUpTo, noneFrom, minProfessionalYears, shortTermUnderYears } =
    rule.value;
  const land = sale.landPrice - sale.landCost;
  const building =
    sale.price - sale.landPrice - (sale.buildingCost - sale.deducted);
  const recent = fullYears(sale.acquired, sale.date) < shortTermUnderYears;
  // A loss on a depreciable asset is short term; the land is not depreciable.
  const short = recent
    ? land + building
    : building > 0
      ? Math.min(building, sale.deducted)
      : building;
  const long = land + building - short;
  const exemptShare =
    sale.years < minProfessionalYears
      ? 0
      : Math.min(
          1,
          Math.max(0, (noneFrom - sale.average) / (noneFrom - fullUpTo)),
        );
  const taxable = (gain) => (gain > 0 ? gain * (1 - exemptShare) : gain);
  return {
    gain: round2(land + building),
    shortTerm: round2(short),
    longTerm: round2(long),
    exemptShare: Math.round(exemptShare * 10000) / 10000,
    shortTermTaxable: round2(taxable(short)),
    longTermTaxable: round2(taxable(long)),
    rule: { url: rule.url, checkedOn: rule.checkedOn, ...rule.value },
  };
}

/** Réel result of the activity, sale excluded, before past LMNP deficits. */
function reelResult(activity, carryforwardAllowed, deficitsLeft) {
  const { reel, total } = activity;
  const beforeDepreciation =
    total -
    reel.propertyCharges -
    reel.taxes -
    reel.interest -
    reel.activityCharges -
    reel.ownerContributions;
  // CGI art. 39 C: the limit counts the charges of the property only
  // (BOI-BIC-AMT-20-40-10-20, § 60 and 70), so the others can make a deficit.
  const limit = Math.max(
    0,
    total - reel.propertyCharges - reel.taxes - reel.interest,
  );
  const used = Math.min(reel.depreciation, limit);
  const profit = beforeDepreciation - used;
  if (reel.stock > 0 && !carryforwardAllowed)
    throw new Error(
      "The rules of this year do not allow deferred depreciation to be used.",
    );
  const usable = Math.min(reel.stock, Math.max(0, profit));
  const stockUsed =
    reel.stockUsed ?? Math.min(usable, Math.max(0, profit - deficitsLeft));
  if (stockUsed > usable)
    throw new Error(
      `reel.deferredDepreciationUsed cannot exceed ${round2(usable)} (the stock and the profit of the year).`,
    );
  return {
    accounting: beforeDepreciation - reel.depreciation,
    addedBack: reel.depreciation - used,
    stockUsed,
    result: profit - stockUsed,
    stockEnd: reel.stock - stockUsed + reel.depreciation - used,
  };
}

function businessLines(activity, computed, gain, forms) {
  const { reel, total } = activity;
  const charges =
    reel.propertyCharges +
    reel.taxes +
    reel.activityCharges +
    reel.ownerContributions +
    reel.depreciation;
  const { result, accounting, addedBack, stockUsed } = computed;
  const amounts = {
    receipts: total,
    totalReceipts: total,
    externalCharges: reel.propertyCharges + reel.activityCharges,
    taxes: reel.taxes,
    ownerContributions: reel.ownerContributions,
    ownerContributionsDetail: reel.ownerContributions,
    depreciation: reel.depreciation,
    totalCharges: charges,
    operatingResult: total - charges,
    financialCharges: reel.interest,
    [accounting >= 0 ? "accountingProfit" : "accountingLoss"]:
      Math.abs(accounting),
    depreciationAddedBack: addedBack,
    otherDeductions: stockUsed,
    [result >= 0 ? "profitBeforeDeficits" : "lossBeforeDeficits"]:
      Math.abs(result),
    [result >= 0 ? "profit" : "loss"]: Math.abs(result),
  };
  if (activity.social) {
    const gross = result + reel.ownerContributions + (gain?.shortTerm ?? 0);
    amounts[gross >= 0 ? "grossSocialProfit" : "grossSocialLoss"] =
      Math.abs(gross);
  }
  const optional = [
    "ownerContributions",
    "ownerContributionsDetail",
    "grossSocialProfit",
    "grossSocialLoss",
  ];
  return Object.entries(amounts)
    .filter(([key, value]) => value !== 0 || !optional.includes(key))
    .map(([meaning, value]) => ({
      form: meaning.startsWith("grossSocial") ? "2033-D-SD" : "2033-B-SD",
      line: forms.businessReturn?.lines[meaning] ?? null,
      meaning,
      amount: Math.round(value),
    }));
}

function prepare(input) {
  const taxYear = reqNum(input, "taxYear");
  const status = reqEnum(input, "status", ["LMNP", "LMP"]);
  const { rules, settled } = loadYear(taxYear);
  const forms = loadForms(taxYear);
  const rawActivities = reqList(input, "activities");
  if (rawActivities.length === 0) throw new Error('"activities" is empty.');
  const activities = rawActivities.map((raw) =>
    readActivity(raw, status, taxYear),
  );

  const oldest = taxYear - rules.lmnpDeficitYears.value;
  const deficits = reqList(input, "priorLmnpDeficits").map((d) => ({
    year: reqNum(d, "year"),
    amount: reqNum(d, "amount"),
  }));
  if (deficits.some((d) => d.year >= taxYear))
    throw new Error('"priorLmnpDeficits" must be older than taxYear.');
  const alive = deficits
    .filter((d) => d.year >= oldest)
    .sort((a, b) => a.year - b.year);
  const expired = deficits.filter((d) => d.year < oldest);

  const boxes = new Map();
  const warnings = [];
  const attachments = new Set();
  const personal = forms.personalReturn;
  /** Adds an amount to a box of a declarant; amounts of several activities add up. */
  const fill = (meaning, declarant, amount, body = true) => {
    const lines =
      body === false && personal?.linesWithoutApprovedBody?.[meaning]
        ? personal.linesWithoutApprovedBody
        : personal?.lines;
    if (personal && !lines[meaning])
      throw new Error(`rules/forms/${taxYear}.json has no line "${meaning}".`);
    const box = lines?.[meaning][DECLARANTS.indexOf(declarant)] ?? null;
    const key = `${box ?? meaning}|${declarant}`;
    const current = boxes.get(key) ?? {
      form: "2042 C PRO",
      box,
      declarant,
      meaning,
      amount: 0,
    };
    if (amount === true) current.amount = true;
    else if (meaning.endsWith(".months"))
      current.amount = Math.max(current.amount, amount);
    else current.amount += amount;
    boxes.set(key, current);
  };
  const social = new Map();
  const fillSocial = (declarant, amount) =>
    social.set(declarant, (social.get(declarant) ?? 0) + amount);
  const transmit = new Set();

  let householdLmnp = 0;
  let deficitsLeft =
    status === "LMNP" ? alive.reduce((sum, d) => sum + d.amount, 0) : 0;
  const deficitsLeftAtStart = deficitsLeft;
  const prefix = status.toLowerCase();

  const details = activities.map((activity) => {
    const { regime, split } = activity;
    const gain = activity.sale ? professionalGain(activity.sale) : null;
    const each = (meaning, amount) => {
      for (const { declarant, share } of split)
        fill(meaning, declarant, amount * share, activity.body);
    };
    if (activity.ceased)
      for (const { declarant } of split)
        fill(`${prefix}.ceased`, declarant, true);
    if (activity.months !== null && activity.months < 12)
      for (const { declarant } of split)
        fill(`${prefix}.months`, declarant, activity.months);
    if (activity.ownership === "spouses_indivision" && regime === "micro")
      warnings.push(
        "Home owned by both spouses: indivision is in principle excluded from micro-BIC. BOI-BIC-DECLA-10-10-20 (§ 80) accepts a business run in the name of the only registered spouse; it does not name furnished letting. Get the SIE to confirm before using these boxes.",
      );
    if (activity.social && status === "LMNP")
      for (const { declarant } of split) transmit.add(declarant);

    // Guest rooms are judged on taxable income, not on receipts.
    const threshold = rules.guestRoomSocialIncomeThreshold.value;
    const checkGuestRooms = (income) => {
      if (
        activity.social ||
        !activity.receipts.some((r) => r.category === "chambre_hotes")
      )
        return;
      if (threshold === null)
        warnings.push(
          "Guest rooms: the income above which social contributions apply is not in the rules of this year. Look for it on an official page.",
        );
      else if (income > threshold)
        warnings.push(
          `Guest rooms: a taxable income above ${threshold} EUR owes URSSAF/SSI contributions. Check "socialContributions".`,
        );
    };

    if (regime === "micro") {
      let taxable = 0;
      for (const { category, amount, zone } of activity.receipts) {
        const standard = rules.microBicAllowanceRate.value[category];
        const zoneRule = rules.classifiedZoneAllowance.value;
        if (zone && (!zoneRule || category !== "classified_tourist"))
          throw new Error(
            '"zoneAllowance" is for classified_tourist, in the years whose rules have it.',
          );
        const rate = zone ? zoneRule.rate : standard;
        taxable += Math.max(
          0,
          amount - Math.max(amount * rate, rules.microBicMinAllowance.value),
        );
        if (status === "LMP") {
          each("lmp.micro.receipts", amount);
          if (rate !== 0.5)
            warnings.push(
              `LMP and ${category}: the form has one box for professional furnished lettings, described with a 50 % allowance, while the allowance of the year is ${Math.round(rate * 100)} %. Ask the SIE which box to use before filing.`,
            );
          continue;
        }
        const group = activity.social ? "lmnp.microSocial" : "lmnp.micro";
        let line = LINE_OF_CATEGORY[category];
        if (zone) {
          if (!personal || personal.lines[`${group}.classifiedZone`])
            line = "classifiedZone";
          else
            warnings.push(
              `The ${taxYear} form has no box for the special allowance of zones B2 and C: the classified box applies ${Math.round(standard * 100)} %. Ask the SIE how to claim it.`,
            );
        }
        each(`${group}.${line}`, amount);
      }
      checkGuestRooms(taxable);
      if (gain) {
        const net = (value, name) => {
          if (value !== 0)
            each(
              `lmp.micro.${name}Term${value > 0 ? "Gain" : "Loss"}`,
              Math.abs(value),
            );
        };
        net(gain.shortTermTaxable, "short");
        net(gain.longTermTaxable, "long");
      }
      if (status === "LMNP")
        householdLmnp += split.reduce((s, x) => s + x.share, 0) * taxable;
      return {
        regime,
        taxableAfterAllowance: round2(taxable),
        note: "Report the gross receipts: the tax office applies the allowance.",
        ...(gain ? { professionalGain: gain } : {}),
      };
    }

    const inHousehold = split.reduce((s, x) => s + x.share, 0);
    const computed = reelResult(
      activity,
      rules.amortizationCarryforwardAllowed.value,
      inHousehold > 0 ? deficitsLeft / inHousehold : 0,
    );
    checkGuestRooms(computed.result);
    const total = computed.result + (gain?.shortTermTaxable ?? 0);
    const group =
      status === "LMP"
        ? "lmp.reel"
        : activity.social
          ? "lmnp.reelSocial"
          : "lmnp.reel";
    each(`${group}.${total >= 0 ? "profit" : "deficit"}`, Math.abs(total));
    if (gain) {
      if (gain.shortTermTaxable !== 0)
        each(
          `lmp.reel.shortTerm${gain.shortTermTaxable > 0 ? "Gain" : "Loss"}Included`,
          Math.abs(gain.shortTermTaxable),
        );
      if (gain.longTermTaxable > 0)
        each("lmp.reel.longTermGain", gain.longTermTaxable);
      if (gain.longTermTaxable < 0)
        warnings.push(
          "Long-term loss on the sale: it has no box here and only offsets long-term gains. Ask an accountant.",
        );
    }
    if (activity.social)
      for (const { declarant, share } of split)
        fillSocial(
          declarant,
          share *
            (computed.result +
              activity.reel.ownerContributions +
              (gain?.shortTerm ?? 0)),
        );
    if (status === "LMNP") {
      householdLmnp += inHousehold * computed.result;
      deficitsLeft = Math.max(
        0,
        deficitsLeft - Math.max(0, inHousehold * computed.result),
      );
    }

    attachments.add("2031-SD and 2031 bis-SD (business area, online only)");
    attachments.add(
      "2033-B-SD, 2033-C-SD (fixed assets and depreciation), 2033-D-SD, 2033-E-SD (2033-F-SD and 2033-G-SD are for companies); 2033-A-SD (balance sheet) is optional for a sole owner under the receipt limits of BOI-BIC-DECLA-30-20-10, § 100",
    );
    if (activity.reel.stock > 0 || computed.addedBack > 0)
      attachments.add(
        "Follow-up statement of the depreciation not deducted, one per property (BOI-FORM-000038)",
      );
    if (activity.ownership !== "sole")
      attachments.add(
        "One 2031-SD for the co-owned rental, and the share of each co-owner. Frame E of 2031 bis-SD names de facto companies, not a plain indivision: ask the SIE how to give the shares",
      );
    return {
      regime,
      businessReturn: businessLines(activity, computed, gain, forms),
      nonProfessionalFrame:
        status === "LMNP"
          ? `2031 bis-SD, frame I, line for furnished lettings ${activity.social ? "subject to" : "not subject to"} social security contributions, carried to 2031-SD, box 7${computed.result >= 0 ? "a" : "b"}: ${Math.round(Math.abs(computed.result))}`
          : null,
      deferredDepreciation: {
        start: round2(activity.reel.stock),
        used: round2(computed.stockUsed),
        added: round2(computed.addedBack),
        end: round2(computed.stockEnd),
      },
      ...(gain
        ? {
            professionalGain: gain,
            saleNote:
              "The 2033-B lines above leave the sale out, except the gross social income: the accountant books it and fills frame III of 2033-C.",
          }
        : {}),
    };
  });

  const deficitBoxes = [];
  if (status === "LMNP")
    for (const { year, amount } of alive) {
      const box = personal
        ? Object.entries(personal.priorLmnpDeficits).find(
            ([, y]) => y === year,
          )?.[0]
        : null;
      if (amount > 0)
        deficitBoxes.push({
          form: "2042 C PRO",
          box: box ?? null,
          meaning: `LMNP deficit of ${year} not used yet`,
          amount: Math.round(amount),
        });
    }
  else if (deficits.length > 0)
    warnings.push(
      "LMNP deficits cannot be used while the household is LMP, not even against professional letting profits. They wait, within ten years, for a year as LMNP (BOI-BIC-CHAMP-40-20, § 250). The 2042 C PRO boxes are left out here.",
    );
  if (expired.length > 0)
    warnings.push(
      `LMNP deficits lost (older than ten years): ${expired.map((d) => `${d.year} (${d.amount} EUR)`).join(", ")}.`,
    );

  // What the tax office will use, oldest deficit first.
  let available = Math.max(0, householdLmnp);
  const carried = alive.map((d) => {
    const used = status === "LMNP" ? Math.min(d.amount, available) : 0;
    available -= used;
    return { year: d.year, amount: round2(d.amount - used) };
  });
  if (status === "LMNP" && householdLmnp < 0)
    carried.push({ year: taxYear, amount: round2(-householdLmnp) });

  const privateGain = optNum(input, "privateGain");
  if (privateGain > 0 && status === "LMP")
    throw new Error('"privateGain" is for an LMNP sale. For LMP use "sale".');
  const saleBox =
    privateGain > 0
      ? [
          {
            form: "2042 C",
            box: personal?.privateGainLine?.value ?? null,
            meaning:
              "net gain on the property, already taxed through the notary (reference income only)",
            amount: Math.round(privateGain),
          },
        ]
      : [];

  if (status === "LMP")
    warnings.push(
      "LMP: a deficit reduces the general income without limit; what is left is carried forward six years in the 2042 section for general deficits. Expenses of a property bought off plan before its letting follow a one-third rule (BOI-BIC-CHAMP-40-20, § 360 to 390), not prepared here.",
    );
  if (status === "LMP")
    warnings.push(
      "LMP is judged again each year, on the receipts and the other earned income of the household. Not LMP this year: every box changes, and a sale follows the rules of private gains.",
    );
  if (
    activities.some(
      (a) => a.social && a.regime === "reel" && a.reel.ownerContributions === 0,
    )
  )
    warnings.push(
      "ownerSocialContributions is zero: when the charges include the owner's URSSAF/SSI contributions, give them apart, they are added back in the gross social income.",
    );
  if (
    activities.some(
      (a) =>
        a.regime === "reel" && a.reel.stock > 0 && a.reel.stockUsed === null,
    ) &&
    deficitsLeftAtStart > 0
  )
    warnings.push(
      "Past deficits were used before the deferred depreciation, because they expire. This is a choice: deferredDepreciationUsed changes it.",
    );
  if (settled)
    warnings.push(
      `The filing season for ${taxYear} income is over. Nothing filed: file now, late. Already filed with other amounts: correct the return with the SIE. Look up today's dates and procedure; give no penalty amount.`,
    );
  if (activities.some((a) => a.sale))
    warnings.push(
      "Sale: the split between short and long term and the exempt share are computed, not the tax or the contributions. depreciationDeducted must run to the day of the sale. Other reliefs (retirement, real estate) are not looked at: have an accountant check it.",
    );
  if (!settled)
    warnings.push(
      "Open year: the law can still change. This is a draft, not a return.",
    );
  if (personal === null) warnings.push(forms.note);
  for (const note of personal?.notes ?? [])
    if (
      activities.some(
        (a) =>
          a.social &&
          a.receipts.some((r) => r.category === "unclassified_tourist"),
      )
    )
      warnings.push(note);

  const section = forms.socialSection?.lines;
  if (
    status === "LMNP" &&
    activities.filter((a) => a.regime === "reel").length > 1 &&
    activities.some((a) => a.reel?.stock > 0 && a.reel.stockUsed === null)
  )
    warnings.push(
      "Several réel activities: the default use of deferred depreciation looks at each one alone. Check deferredDepreciationUsed when one has a loss.",
    );
  const socialRows = [
    ...[...transmit].map((declarant) => ({
      declarant,
      box: section?.transmitLmnp[DECLARANTS.indexOf(declarant)] ?? null,
      meaning:
        "tick: income subject to social contributions as self-employed (sent to URSSAF)",
      amount: true,
    })),
    ...[...social].map(([declarant, amount]) => ({
      declarant,
      box:
        section?.[amount >= 0 ? "grossSocialProfit" : "grossSocialLoss"][
          DECLARANTS.indexOf(declarant)
        ] ?? null,
      meaning: `gross social income, ${amount >= 0 ? "positive" : "negative"}`,
      amount: Math.round(Math.abs(amount)),
    })),
  ];
  if (socialRows.length > 0 && !section)
    warnings.push(
      "The social section of this year was not read: find its boxes in the 2041-DRI notice of the year.",
    );

  const source = (id) => {
    const { title, url, archivedCopy, checkedOn } = forms.sources[id];
    return { title, url, ...(archivedCopy ? { archivedCopy } : {}), checkedOn };
  };
  return {
    taxYear,
    filingYear: forms.filingYear,
    status,
    draft: !settled || personal === null,
    personalReturn: [
      ...[...boxes.values()].map((b) => ({
        ...b,
        label: labelOf(b.meaning),
        amount: b.amount === true ? "tick" : Math.round(b.amount),
      })),
      ...deficitBoxes,
      ...saleBox,
    ],
    ...(socialRows.length > 0 ? { socialSection: socialRows } : {}),
    activities: details,
    ...(status === "LMNP"
      ? {
          household: {
            resultBeforePastDeficits: round2(householdLmnp),
            taxableAfterPastDeficits: round2(available),
            deficitsCarriedToNextYear: carried.filter((d) => d.amount > 0),
          },
        }
      : {}),
    attachments: [...attachments],
    businessReturnDeadline: activities.some((a) => a.regime === "reel")
      ? forms.businessReturnDeadline
        ? {
            date: forms.businessReturnDeadline.value,
            onlineExtraDays: forms.businessReturnDeadline.electronicExtraDays,
            ...source(forms.businessReturnDeadline.source),
          }
        : "Filing season over: a missing or wrong return has to be corrected."
      : null,
    warnings: [...new Set(warnings)],
    sources: Object.keys(forms.sources).map(source),
    disclaimer:
      "Draft figures to copy and check. Nothing was filed. Educational, not regulated tax advice.",
  };
}

runMain(() => prepare(readInput(HELP)));
