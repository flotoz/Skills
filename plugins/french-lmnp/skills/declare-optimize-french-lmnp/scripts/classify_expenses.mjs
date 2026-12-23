#!/usr/bin/env node
/**
 * Deterministic French LMNP/LMP invoice classifier (zero dependencies).
 *
 * - A repeated supplier + invoice number + amount is removed; any other
 *   likeness is flagged, never removed.
 * - Invoices dated before the activity, or in another year, are set apart.
 * - BOI-BIC-CHG-20-30-10: an item up to the unit threshold (rules/<year>.json)
 *   is a charge only for upkeep or a one-off renewal. A first furnishing or a
 *   full renewal is judged in total, items set apart included.
 * - Whatever a doubt could tip to the other side is flagged, never decided.
 */
import {
  isMissing,
  parseDay,
  readInput,
  reqNum,
  round2,
  runMain,
} from "./common.mjs";
import { loadYear } from "./rules.mjs";

const BATCHES = {
  initial_furnishing: "Initial furnishing",
  full_renewal: "Full renewal",
};
const CHARGES = ["maintenance_consumable", "recurring_charge"];
const KINDS = [
  ...Object.keys(BATCHES),
  "renewal_equipment",
  "works",
  ...CHARGES,
];
const HIGHEST_VAT = 0.2;

const HELP = `Usage:
  node classify_expenses.mjs --file invoices.json | --json '<json>' | < invoices.json
  Option: --rules-dir <folder> (default: the bundled ../rules)

Input:
  taxYear (income year), activityStartDate ("YYYY-MM-DD")
  items: array of
    id, supplier, description, date ("YYYY-MM-DD"), amountTtc
    invoiceNumber (optional)
    amountHt, or vatRate (0.20, 0.10, 0.055 or 0 when the invoice shows no VAT);
      with neither, an item whose class depends on the VAT is flagged
    kind: ${KINDS.join(" | ")}
      full_renewal = all the furniture; renewal_equipment = one item replaced
      works = improvement or fixture built into the property (repairs are maintenance_consumable)
    needsAffectationCheck (true for a personal delivery or a tool with other uses)
`;

function checkItem(raw, index) {
  const label = `items[${index}] (${raw?.id ?? "no id"})`;
  if (typeof raw?.supplier !== "string" || !raw.supplier.trim())
    throw new Error(`${label}: supplier is required.`);
  parseDay(raw.date, `${label} date`);
  reqNum(raw, "amountTtc", { label: `${label} amountTtc` });
  if (
    !isMissing(raw.amountHt) &&
    reqNum(raw, "amountHt", { label: `${label} amountHt` }) > raw.amountTtc
  )
    throw new Error(`${label}: amountHt must not exceed amountTtc.`);
  if (!isMissing(raw.vatRate))
    reqNum(raw, "vatRate", { max: 1, label: `${label} vatRate` });
  if (!KINDS.includes(raw.kind))
    throw new Error(`${label}: kind must be one of ${KINDS.join(", ")}.`);
}

/** Lowest and highest amount without VAT that the invoice allows. */
function htRange({ amountHt, amountTtc, vatRate }) {
  if (!isMissing(amountHt)) return [amountHt, amountHt];
  if (!isMissing(vatRate)) return Array(2).fill(amountTtc / (1 + vatRate));
  return [amountTtc / (1 + HIGHEST_VAT), amountTtc];
}

const doubtOf = (item) => {
  if (item.possibleDuplicate)
    return "Possible duplicate: same supplier with the same date and amount, or the same invoice number with another amount. Confirm that it is a separate purchase.";
  return item.needsAffectationCheck
    ? "Confirm that it is used only for the furnished rental (personal delivery or a tool with other uses)."
    : null;
};

function classify(input) {
  const taxYear = reqNum(input, "taxYear");
  const threshold = loadYear(taxYear).rules.smallEquipmentThresholdHt.value;
  parseDay(input.activityStartDate, "activityStartDate");
  if (!Array.isArray(input.items)) throw new Error('"items" must be an array.');
  input.items.forEach(checkItem);

  const out = {
    deductibleExpenses: [],
    capitalizedAssets: [],
    flaggedForUserConfirmation: [],
    excludedPriorToStart: [],
    excludedOtherTaxYear: [],
    duplicatesRemoved: [],
  };
  const invoicesSeen = new Map();
  const purchasesSeen = new Map();
  const kept = [];
  const setApart = [];

  for (const raw of input.items) {
    const amount = round2(raw.amountTtc);
    const number = raw.invoiceNumber ? String(raw.invoiceNumber).trim() : null;
    const supplier = raw.supplier.toLowerCase().trim();
    const invoice = number ? `${supplier}|${number}` : null;
    const purchase = `${raw.date}|${supplier}|${amount}`;
    const [htLow, htHigh] = htRange(raw);
    const entry = {
      id: raw.id,
      date: raw.date,
      supplier: raw.supplier,
      description: raw.description,
      kind: raw.kind,
      ...(number ? { invoiceNumber: number } : {}),
      amountTtc: amount,
      amountHt: htLow === htHigh ? round2(htLow) : null,
    };
    if (invoice && invoicesSeen.get(invoice) === amount) {
      out.duplicatesRemoved.push(entry);
      continue;
    }
    const twins = purchasesSeen.get(purchase) ?? [];
    const possibleDuplicate =
      (invoice !== null && invoicesSeen.has(invoice)) ||
      (twins.length > 0 && (!number || twins.includes(null)));
    if (invoice && !invoicesSeen.has(invoice))
      invoicesSeen.set(invoice, amount);
    purchasesSeen.set(purchase, [...twins, number]);

    const item = {
      entry,
      kind: raw.kind,
      htLow,
      htHigh,
      doubt: doubtOf({ ...raw, possibleDuplicate }),
    };
    const beforeStart = raw.date < input.activityStartDate;
    if (!beforeStart && raw.date.startsWith(`${taxYear}-`)) {
      kept.push(item);
      continue;
    }
    // Not a charge of this year, but part of the same furnishing.
    if (raw.kind in BATCHES)
      setApart.push({
        ...item,
        doubt: item.doubt ?? raw.kind === "full_renewal",
      });
    if (beforeStart)
      out.excludedPriorToStart.push(
        raw.kind === "initial_furnishing"
          ? {
              ...entry,
              note: "Not a charge, but furniture used for the letting can enter the depreciable assets at its value on the start date.",
            }
          : entry,
      );
    else out.excludedOtherTaxYear.push(entry);
  }

  // Lowest total: sure items, lowest amounts. Highest: doubtful ones included.
  const batches = Object.fromEntries(
    Object.keys(BATCHES).map((kind) => {
      const items = [...kept, ...setApart].filter((i) => i.kind === kind);
      const sum = (list, key) => list.reduce((s, i) => s + i[key], 0);
      return [
        kind,
        {
          lowestHt: round2(
            sum(
              items.filter((i) => !i.doubt),
              "htLow",
            ),
          ),
          highestHt: round2(sum(items, "htHigh")),
        },
      ];
    }),
  );
  const add = (list, item, field, text) =>
    out[list].push({ ...item.entry, [field]: text });
  const flagged = (item, reason) =>
    add("flaggedForUserConfirmation", item, "reason", reason);
  const byThreshold = (item, low, high, label) => {
    if (low > threshold)
      add(
        "capitalizedAssets",
        item,
        "rule",
        `${label} above ${threshold} EUR excluding VAT: depreciate (BOI-BIC-CHG-20-30-10)`,
      );
    else if (high <= threshold)
      add(
        "deductibleExpenses",
        item,
        "rule",
        `${label} up to ${threshold} EUR excluding VAT: charge (BOI-BIC-CHG-20-30-10)`,
      );
    else
      flagged(
        item,
        `${label} is between ${round2(low)} and ${round2(high)} EUR excluding VAT, on both sides of the ${threshold} EUR threshold: confirm the VAT and the doubtful items first.`,
      );
  };

  for (const item of kept) {
    if (item.doubt) flagged(item, item.doubt);
    else if (CHARGES.includes(item.kind))
      add("deductibleExpenses", item, "rule", "Recurring charge or upkeep");
    else if (item.kind === "works")
      add(
        "capitalizedAssets",
        item,
        "rule",
        "Improvement or fixture: depreciate with the works",
      );
    else if (item.kind in batches)
      byThreshold(
        item,
        batches[item.kind].lowestHt,
        batches[item.kind].highestHt,
        `${BATCHES[item.kind]}, total`,
      );
    else byThreshold(item, item.htLow, item.htHigh, "Unit value");
  }

  return {
    taxYear,
    activityStartDate: input.activityStartDate,
    unitThresholdHt: threshold,
    batches,
    totalsTtc: Object.fromEntries(
      Object.entries(out).map(([name, list]) => [
        name,
        round2(list.reduce((sum, i) => sum + i.amountTtc, 0)),
      ]),
    ),
    ...out,
  };
}

runMain(() => classify(readInput(HELP)));
