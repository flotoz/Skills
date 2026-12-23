#!/usr/bin/env node
/**
 * Deterministic French LMNP/LMP invoice & expense classifier (zero dependencies).
 *
 * Enforces:
 * - Duplicate invoice removal (by invoiceNumber, or date + supplier + amountTtc)
 * - Cutoff by activityStartDate / taxYear (prior-year expenses excluded from year N charges)
 * - BOI-BIC-CHG-20-30-10 small-equipment rule: unit items <= unitThresholdHt
 *   (verified live, historically 500 EUR HT) are expensed ONLY for ongoing
 *   maintenance or unit renewals; initial furnishing or full furniture renewal
 *   exceeding unitThresholdHt in aggregate MUST be capitalized and depreciated.
 * - Flags mixed-use tools or items delivered to a personal address for user confirmation.
 *
 * Usage:
 *   node classify_expenses.mjs --help
 *   node classify_expenses.mjs --file invoices.json
 *   echo '<json>' | node classify_expenses.mjs
 */

import fs from "node:fs";

const HELP_TEXT = `Usage:
  node classify_expenses.mjs --help
  node classify_expenses.mjs --file <path-to-invoices.json>
  node classify_expenses.mjs --json '<json-payload>'
  echo '<json-payload>' | node classify_expenses.mjs

Required JSON input fields:
  taxYear (number, e.g. 2026)
  activityStartDate (string "YYYY-MM-DD", e.g. "2026-01-01")
  verifiedUnitThresholdHt (number — verify BOI-BIC-CHG-20-30-10 live, e.g. 500)
  items (array of objects):
    id (string — filename or label)
    invoiceNumber (string, optional)
    date (string "YYYY-MM-DD")
    supplier (string)
    description (string)
    amountTtc (number)
    amountHt (number, optional — defaults to amountTtc / 1.20 if omitted)
    kind: "initial_furnishing" | "renewal_equipment" | "maintenance_consumable" | "recurring_charge"
    needsAffectationCheck (boolean, optional — true if personal delivery or multipurpose tool)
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
    throw new Error("No JSON input provided. Use --help for schema.");
  }
  return JSON.parse(stdin);
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function classify(input) {
  const taxYear = Number(input.taxYear);
  const activityStartDate = String(input.activityStartDate || "");
  const thresholdHt = Number(input.verifiedUnitThresholdHt);
  if (
    !taxYear ||
    !/^\d{4}-\d{2}-\d{2}$/.test(activityStartDate) ||
    Number.isNaN(thresholdHt)
  ) {
    throw new Error(
      "Missing or invalid taxYear, activityStartDate (YYYY-MM-DD), or verifiedUnitThresholdHt.",
    );
  }
  if (!Array.isArray(input.items)) {
    throw new Error('"items" must be an array.');
  }

  const seenInvoiceNumbers = new Set();
  const seenFingerprints = new Set();

  const duplicatesRemoved = [];
  const excludedPriorToStart = [];
  const excludedOtherTaxYear = [];
  const validYearItems = [];

  for (const raw of input.items) {
    const amountTtc = Number(raw.amountTtc);
    const amountHt =
      raw.amountHt !== undefined && raw.amountHt !== null
        ? Number(raw.amountHt)
        : amountTtc / 1.2;
    const invNo = raw.invoiceNumber ? String(raw.invoiceNumber).trim() : null;
    const fp = `${raw.date}|${String(raw.supplier || "")
      .toLowerCase()
      .trim()}|${round2(amountTtc)}`;

    if ((invNo && seenInvoiceNumbers.has(invNo)) || seenFingerprints.has(fp)) {
      duplicatesRemoved.push({ id: raw.id, invoiceNumber: invNo, amountTtc });
      continue;
    }
    if (invNo) seenInvoiceNumbers.add(invNo);
    seenFingerprints.add(fp);

    if (raw.date < activityStartDate) {
      excludedPriorToStart.push({
        id: raw.id,
        date: raw.date,
        description: raw.description,
        amountTtc: round2(amountTtc),
        reason: `Invoice date (${raw.date}) is prior to activityStartDate (${activityStartDate})`,
      });
      continue;
    }

    if (!String(raw.date).startsWith(`${taxYear}-`)) {
      excludedOtherTaxYear.push({
        id: raw.id,
        date: raw.date,
        amountTtc: round2(amountTtc),
      });
      continue;
    }

    validYearItems.push({ ...raw, amountTtc, amountHt });
  }

  // BOI-BIC-CHG-20-30-10: aggregate initial_furnishing HT
  const confirmedInitialHt = validYearItems
    .filter((i) => i.kind === "initial_furnishing" && !i.needsAffectationCheck)
    .reduce((acc, i) => acc + i.amountHt, 0);
  const capitalizeInitialBatch = confirmedInitialHt > thresholdHt;

  const deductibleExpenses = [];
  const capitalizedAssets = [];
  const flaggedForUserConfirmation = [];

  for (const item of validYearItems) {
    const entry = {
      id: item.id,
      date: item.date,
      supplier: item.supplier,
      description: item.description,
      kind: item.kind,
      amountHt: round2(item.amountHt),
      amountTtc: round2(item.amountTtc),
    };

    if (item.needsAffectationCheck) {
      flaggedForUserConfirmation.push({
        ...entry,
        reason:
          "Confirm 100% exclusive affectation to the furnished rental property (personal delivery address or multipurpose tool/material).",
      });
      continue;
    }

    if (
      item.kind === "recurring_charge" ||
      item.kind === "maintenance_consumable"
    ) {
      deductibleExpenses.push({
        ...entry,
        rule: "Immediate deductible charge (recurring / maintenance)",
      });
    } else if (item.kind === "initial_furnishing") {
      if (capitalizeInitialBatch || item.amountHt > thresholdHt) {
        capitalizedAssets.push({
          ...entry,
          rule: "BOI-BIC-CHG-20-30-10: initial furnishing batch exceeds unit threshold in aggregate -> capitalize & depreciate",
        });
      } else {
        deductibleExpenses.push({
          ...entry,
          rule: "Initial furnishing aggregate <= threshold -> deductible charge",
        });
      }
    } else {
      // renewal_equipment
      if (item.amountHt <= thresholdHt) {
        deductibleExpenses.push({
          ...entry,
          rule: `BOI-BIC-CHG-20-30-10: ongoing unit renewal <= ${thresholdHt} EUR HT -> deductible charge`,
        });
      } else {
        capitalizedAssets.push({
          ...entry,
          rule: `Unit value > ${thresholdHt} EUR HT -> capitalize & depreciate`,
        });
      }
    }
  }

  const sumTtc = (arr) => round2(arr.reduce((s, x) => s + x.amountTtc, 0));

  return {
    taxYear,
    activityStartDate,
    verifiedUnitThresholdHt: thresholdHt,
    initialFurnishingAggregateHt: round2(confirmedInitialHt),
    initialFurnishingCapitalizedPerBofip: capitalizeInitialBatch,
    totalsTtc: {
      deductibleExpenses: sumTtc(deductibleExpenses),
      capitalizedAssets: sumTtc(capitalizedAssets),
      flaggedForConfirmation: sumTtc(flaggedForUserConfirmation),
      excludedPriorToStart: sumTtc(excludedPriorToStart),
      duplicatesRemoved: sumTtc(duplicatesRemoved),
    },
    deductibleExpenses,
    capitalizedAssets,
    flaggedForUserConfirmation,
    excludedPriorToStart,
    excludedOtherTaxYear,
    duplicatesRemoved,
  };
}

try {
  const input = readInput();
  const output = classify(input);
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
} catch (err) {
  process.stderr.write(`ERROR: ${err.message}\n`);
  process.exit(1);
}
