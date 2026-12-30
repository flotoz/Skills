#!/usr/bin/env node
// Computes market size, unit economics, break-even and cash need for up to
// several scenarios. Offline, no dependency; reads one JSON file, writes nothing.
//
//   node business-case.mjs --example        print an input file to adapt
//   node business-case.mjs input.json       print a Markdown table
//   node business-case.mjs input.json --json
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Rates are fractions (0.2 = 20%). Every amount is in `currency`.
// Windows PowerShell writes redirected files as UTF-16 or with a byte-order mark.
export function readJson(path) {
  const bytes = readFileSync(path);
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf16le" : "utf8";
  try {
    return JSON.parse(bytes.toString(encoding).replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`${path} is not valid JSON: ${error.message}`, {
      cause: error,
    });
  }
}

export const DEFAULTS = {
  market: {
    population: 0, // people or companies in the launch area
    qualifiedShare: 0, // share that has the problem and could buy
    reachableShare: 0, // share the planned channels can touch
    captureShare: 0, // share of those who buy in one year
    annualValue: 0, // yearly spend per buyer, tax excluded
  },
  sale: {
    price: 0, // paid once, tax included
    unitCost: 0, // making, packing, shipping, warranty
    refundRate: 0,
  },
  subscription: {
    price: 0, // per charge, tax included
    everyMonths: 1, // 1 = charged monthly, 12 = charged yearly
    attachRate: 0, // share of buyers who subscribe
    refundRate: 0, // share of charges refunded
    unitCost: 0, // goods sent for each charge
    months: 0, // average lifetime, in months
  },
  service: {
    costMonthly: 0, // servers, AI, support per customer
    adRevenueMonthly: 0, // per customer
    months: 0, // how long a customer is served
  },
  fees: {
    taxRate: 0, // VAT included in prices
    platformRate: 0, // store commission, on the price without tax
    paymentRate: 0, // card fee, on the price with tax
    paymentFixed: 0, // per charge
  },
  acquisition: {
    costPerCustomer: 0, // used when there is no free phase
  },
  free: {
    conversionRate: 0, // free users who become customers; 0 = no free phase
    costPerSignup: 0,
    costMonthly: 0, // per free user
    adRevenueMonthly: 0, // per free user
    months: 0, // average active months of a free user
  },
  business: {
    upfront: 0, // development, moulds, certification; not the stock
    stockUnits: 0, // units kept in stock, paid at unitCost before any sale
    fixedMonthly: 0, // salaries, tools, insurance
    customersPerMonth: 0,
    horizonMonths: 24,
  },
};

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function merge(base, extra, where) {
  if (!isObject(extra)) throw new Error(`${where} must be an object`);
  const out = structuredClone(base);
  for (const [group, fields] of Object.entries(extra)) {
    if (!Object.hasOwn(DEFAULTS, group))
      throw new Error(`${where}: unknown group "${group}"`);
    if (!isObject(fields))
      throw new Error(`${where}.${group} must be an object`);
    for (const [key, value] of Object.entries(fields)) {
      const name = `${where}.${group}.${key}`;
      if (!Object.hasOwn(DEFAULTS[group], key))
        throw new Error(`${name}: unknown field`);
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
        throw new Error(`${name} must be a number >= 0`);
      if (/(Rate|Share)$/.test(key) && value > 1)
        throw new Error(`${name} is a fraction: write 0.2 for 20%`);
      out[group][key] = value;
    }
  }
  for (const [group, key] of [
    ["business", "horizonMonths"],
    ["subscription", "months"],
    ["service", "months"],
  ]) {
    if (!Number.isInteger(out[group][key]) || out[group][key] > 600)
      throw new Error(
        `${where}.${group}.${key} must be a whole number up to 600`,
      );
  }
  if (
    !Number.isInteger(out.subscription.everyMonths) ||
    out.subscription.everyMonths < 1
  )
    throw new Error(
      `${where}.subscription.everyMonths must be a whole number from 1`,
    );
  if (out.business.horizonMonths < 1)
    throw new Error(`${where}.business.horizonMonths must be at least 1`);
  return out;
}

// Checked per scenario: a scenario may complete the shared inputs.
function complete(out, where) {
  // An amount per month over 0 months would vanish from the result.
  for (const [group, amounts] of [
    ["subscription", ["price", "unitCost"]],
    ["service", ["costMonthly", "adRevenueMonthly"]],
    ["free", ["costMonthly", "adRevenueMonthly"]],
  ])
    if (out[group].months === 0 && amounts.some((key) => out[group][key] > 0))
      throw new Error(`${where}.${group}.months must be above 0`);
  for (const group of ["sale", "subscription"])
    if (out[group].refundRate > 0 && out[group].price === 0)
      throw new Error(
        `${where}.${group}.refundRate has no price to apply to: use the refundRate of what is sold`,
      );
  const { conversionRate, ...freePhase } = out.free;
  if (conversionRate === 0 && Object.values(freePhase).some((v) => v > 0))
    throw new Error(
      `${where}.free.conversionRate must be above 0: if nobody converts, there is no business to compute`,
    );
  return out;
}

export function compute(input) {
  const { market, sale, subscription, service, fees, free, business } = input;
  const qualified = market.population * market.qualifiedShare;
  const reachable = qualified * market.reachableShare;
  const captured = reachable * market.captureShare;

  const withoutTax = (price) => price / (1 + fees.taxRate);
  const chargeFees = (price) =>
    price === 0
      ? 0
      : withoutTax(price) * fees.platformRate +
        price * fees.paymentRate +
        fees.paymentFixed;

  // A refund loses the revenue; the product cost and the fees stay spent.
  const saleMargin =
    withoutTax(sale.price) * (1 - sale.refundRate) -
    chargeFees(sale.price) -
    sale.unitCost;
  const charges = (months) => Math.ceil(months / subscription.everyMonths);
  const perCharge =
    subscription.attachRate *
    (withoutTax(subscription.price) * (1 - subscription.refundRate) -
      chargeFees(subscription.price) -
      subscription.unitCost);
  const monthlyService = service.adRevenueMonthly - service.costMonthly;
  const lifetimeMargin =
    saleMargin +
    perCharge * charges(subscription.months) +
    monthlyService * service.months;

  const acquisitionCost =
    free.conversionRate > 0
      ? (free.costPerSignup +
          (free.costMonthly - free.adRevenueMonthly) * free.months) /
        free.conversionRate
      : input.acquisition.costPerCustomer;
  const contribution = lifetimeMargin - acquisitionCost;

  const stock = business.stockUnits * sale.unitCost;
  const fixedTotal =
    business.upfront + stock + business.fixedMonthly * business.horizonMonths;
  const breakEvenCustomers =
    contribution > 0 ? Math.ceil(fixedTotal / contribution) : null;

  // Constant sales; the cost of acquiring a customer is paid at the sale.
  let cash = -business.upfront - stock;
  let lowest = cash;
  let paybackMonth = null;
  for (let month = 1; month <= business.horizonMonths; month += 1) {
    const charged = charges(Math.min(month, subscription.months));
    const served = Math.min(month, service.months);
    cash +=
      business.customersPerMonth *
        (saleMargin -
          acquisitionCost +
          perCharge * charged +
          monthlyService * served) -
      business.fixedMonthly;
    lowest = Math.min(lowest, cash);
    if (cash < 0) paybackMonth = null;
    else paybackMonth ??= month;
  }

  const warnings = [];
  const plannedPerYear = business.customersPerMonth * 12;
  if (captured > 0 && plannedPerYear > captured * 1.1)
    warnings.push(
      `plans ${Math.round(plannedPerYear)} customers a year but the SOM holds ${Math.round(captured)}`,
    );
  if (plannedPerYear > 0 && plannedPerYear < captured * 0.5)
    warnings.push(
      `the SOM holds ${Math.round(captured)} customers a year but only ${Math.round(plannedPerYear)} are planned`,
    );
  if (plannedPerYear === 0)
    warnings.push("customersPerMonth is 0: cash and payback mean nothing");
  if (subscription.price > 0 && subscription.attachRate === 0)
    warnings.push("attachRate is 0: the subscription earns nothing");

  return {
    warnings,
    tam: qualified * market.annualValue,
    sam: reachable * market.annualValue,
    som: captured * market.annualValue,
    capturedCustomers: Math.round(captured),
    saleMargin,
    lifetimeMargin,
    acquisitionCost,
    contribution,
    ltvToCac: acquisitionCost > 0 ? lifetimeMargin / acquisitionCost : null,
    breakEvenCustomers,
    breakEvenShare:
      breakEvenCustomers !== null && reachable > 0
        ? breakEvenCustomers / reachable
        : null,
    plannedCustomers: Math.round(
      business.customersPerMonth * business.horizonMonths,
    ),
    cashNeed: Math.max(0, -lowest),
    paybackMonth,
    cashAtHorizon: cash,
  };
}

export function run(input) {
  if (!isObject(input)) throw new Error("the input must be a JSON object");
  const {
    currency = "EUR",
    evidence = "",
    scenarios = { base: {} },
    ...shared
  } = input;
  if (typeof evidence !== "string") throw new Error("evidence must be a text");
  if (!isObject(scenarios) || Object.keys(scenarios).length === 0)
    throw new Error("scenarios must be an object with at least one entry");
  const base = merge(DEFAULTS, shared, "input");
  return {
    currency: String(currency),
    evidence,
    results: Object.fromEntries(
      Object.entries(scenarios).map(([name, changes]) => [
        name,
        compute(complete(merge(base, changes, name), name)),
      ]),
    ),
  };
}

const number = (digits) => (value) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const percent = (value) => `${number(2)(value * 100)}%`;
const ROWS = [
  ["TAM per year", "tam", number(0)],
  ["SAM per year (reachable)", "sam", number(0)],
  ["SOM per year (captured)", "som", number(0)],
  ["Customers in the SOM per year", "capturedCustomers", number(0)],
  ["Margin on the sale", "saleMargin", number(2)],
  ["Lifetime margin per customer", "lifetimeMargin", number(2)],
  ["Cost to win a paying customer", "acquisitionCost", number(2)],
  ["Profit per customer after acquisition", "contribution", number(2)],
  ["LTV / CAC", "ltvToCac", number(2)],
  [
    "Customers to break even over the horizon",
    "breakEvenCustomers",
    number(0),
    "never",
  ],
  ["… as a share of the reachable market", "breakEvenShare", percent],
  ["Customers planned over the horizon", "plannedCustomers", number(0)],
  ["Cash needed at the lowest point", "cashNeed", number(0)],
  ["Month the cash is recovered", "paybackMonth", number(0), "not in horizon"],
  ["Cash at the end of the horizon", "cashAtHorizon", number(0)],
];

export function format({ currency, results }) {
  const names = Object.keys(results);
  return [
    `| Amounts in ${currency} | ${names.join(" | ")} |`,
    `| --- | ${names.map(() => "---:").join(" | ")} |`,
    ...ROWS.map(
      ([label, key, show, none = "n/a"]) =>
        `| ${label} | ${names
          .map((name) =>
            results[name][key] === null ? none : show(results[name][key]),
          )
          .join(" | ")} |`,
    ),
    ...names.flatMap((name) =>
      results[name].warnings.map((text) => `\nWarning, ${name}: ${text}.`),
    ),
  ].join("\n");
}

function main(args) {
  if (args.includes("--example")) {
    console.log(
      JSON.stringify(
        {
          currency: "EUR",
          evidence: "",
          ...DEFAULTS,
          scenarios: {
            low: { business: { customersPerMonth: 0 } },
            base: {},
            high: { business: { customersPerMonth: 0 } },
          },
        },
        null,
        2,
      ),
    );
    return;
  }
  const file = args.find((arg) => !arg.startsWith("--"));
  if (!file)
    throw new Error(
      "usage: business-case.mjs <input.json> [--json] | --example",
    );
  const output = run(readJson(file));
  console.log(
    args.includes("--json") ? JSON.stringify(output, null, 2) : format(output),
  );
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`business-case: ${error.message}`);
    process.exitCode = 1;
  }
}
