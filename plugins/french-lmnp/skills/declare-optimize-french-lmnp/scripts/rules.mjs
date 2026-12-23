#!/usr/bin/env node
/**
 * Loads, checks and compares the dated tax rules in ../rules (one file per
 * income year, sales.json by sale date, forms/ for the boxes of the returns,
 * pending/ for acts not in force).
 */
import fs from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  CATEGORIES,
  flag,
  isMissing,
  parseDay,
  requireOfficialUrl,
  runMain,
} from "./common.mjs";

const HELP = `Usage:
  node rules.mjs check                         validate every rules file
  node rules.mjs show --year 2025 [--category long_term]
  node rules.mjs compare --from 2024 --to 2025      rules, then form boxes that changed
  node rules.mjs forms --year 2025             boxes of the returns, with their sources
  node rules.mjs checklist --year 2026 [--category long_term] [--resale]
      prints the "acts" and "rechecked" blocks of legalBasis for an open year.
      Open each url, then fill every null with what you read there
Option: --rules-dir <folder> to use other rules files than the bundled ones.
`;

const RATE = "rate";
const AMOUNT = "amount";
const YEAR_RULES = {
  microBicCeiling: { type: AMOUNT, byCategory: true, recheck: true },
  microBicAllowanceRate: { type: RATE, byCategory: true, recheck: true },
  classifiedZoneAllowance: { type: "table", nullable: true },
  microBicMinAllowance: { type: AMOUNT, recheck: true },
  reelNonMemberFactor: { type: AMOUNT },
  lmpReceiptThreshold: { type: AMOUNT, recheck: true },
  shortTermUrssafThreshold: { type: AMOUNT, recheck: true },
  socialContribRate: { type: RATE, recheck: true },
  deductibleCsgRate: { type: RATE, recheck: true },
  cfeExemptionReceiptCeiling: { type: AMOUNT, recheck: true },
  amortizationCarryforwardAllowed: { type: "boolean", recheck: true },
  dwellingDepreciationCap: { type: AMOUNT, nullable: true },
  dwellingDepreciationMaxRate: { type: RATE, nullable: true },
  smallEquipmentThresholdHt: { type: AMOUNT },
  lmnpDeficitYears: { type: AMOUNT },
  microFoncierCeiling: { type: AMOUNT },
  microFoncierAllowanceRate: { type: RATE },
  unfurnishedSocialContribRate: { type: RATE },
  unfurnishedDeficitGeneralCap: { type: AMOUNT },
  guestRoomSocialIncomeThreshold: { type: AMOUNT, nullable: true },
  primaryResidenceRentCap: { type: "table", nullable: true },
};
const SALE_RULES = {
  reintegrateDepreciation: { type: "boolean", recheck: true },
  capitalGainIrRate: { type: RATE, recheck: true },
  capitalGainSocialRate: { type: RATE, recheck: true },
  acquisitionFeesFlatRate: { type: RATE },
  worksFlatRate: { type: RATE },
  holdingAllowances: { type: "table" },
  surtax: { type: "table" },
  professionalGainExemption: { type: "table" },
};
const STATUSES = ["verified", "to_verify"];

export const rulesDir = () =>
  flag("--rules-dir") ??
  join(dirname(fileURLToPath(import.meta.url)), "../rules");

const readJson = (path) => {
  try {
    return JSON.parse(fs.readFileSync(path, "utf8"));
  } catch (err) {
    throw new Error(`${path}: ${err.message}`);
  }
};

export const availableYears = () =>
  fs
    .readdirSync(rulesDir())
    .filter((name) => /^\d{4}\.json$/.test(name))
    .map((name) => Number(name.slice(0, 4)))
    .sort((a, b) => a - b);

export function checkValue(value, spec, label) {
  if (value === null && spec.nullable) return;
  const valid = {
    rate: () => Number.isFinite(value) && value >= 0 && value <= 1,
    amount: () => Number.isFinite(value) && value >= 0,
    boolean: () => typeof value === "boolean",
    table: () => value !== null && typeof value === "object",
  }[spec.type]();
  if (!valid) throw new Error(`${label}: invalid value for a ${spec.type}.`);
}

function checkSource(source, label) {
  requireOfficialUrl(source?.url, label);
  parseDay(source.checkedOn, `${label} checkedOn`);
  // Official copy gone: the archive must be of that very address.
  if (
    source.archivedCopy !== undefined &&
    source.archivedCopy.replace(
      /^https:\/\/web\.archive\.org\/web\/\d{14}\//,
      "",
    ) !== source.url
  )
    throw new Error(
      `${label}: archivedCopy must be a web.archive.org copy of url.`,
    );
}

function checkEntry(entry, sources, label) {
  if (!STATUSES.includes(entry?.status))
    throw new Error(`${label}: status must be ${STATUSES.join(" or ")}.`);
  if (!sources?.[entry.source])
    throw new Error(`${label}: unknown source "${entry.source}".`);
}

function checkKeys(rules, specs, file) {
  for (const key of Object.keys(specs))
    if (!rules?.[key]) throw new Error(`${file}: missing rule ${key}.`);
  for (const key of Object.keys(rules))
    if (!specs[key]) throw new Error(`${file}: unknown rule ${key}.`);
}

function checkSources(data, file) {
  for (const [id, source] of Object.entries(data.sources ?? {}))
    checkSource(source, `${file} source ${id}`);
}

export function loadYear(year) {
  const file = `${year}.json`;
  if (!fs.existsSync(join(rulesDir(), file)))
    throw new Error(
      `No rules file for ${year} (available: ${availableYears().join(", ")}). Never use another year instead: verify the law of ${year} and create the file (references/live-legislation-protocol.md).`,
    );
  const data = readJson(join(rulesDir(), file));
  if (data.incomeYear !== year)
    throw new Error(`${file}: incomeYear must be ${year}.`);
  if (typeof data.settled !== "boolean")
    throw new Error(`${file}: settled must be true or false.`);
  checkSources(data, file);
  if (data.settled && !data.sources[data.settledBySource])
    throw new Error(`${file}: a settled year needs settledBySource.`);
  checkKeys(data.rules, YEAR_RULES, file);
  for (const [key, spec] of Object.entries(YEAR_RULES)) {
    const entry = data.rules[key];
    const label = `${file} ${key}`;
    checkEntry(entry, data.sources, label);
    if (!spec.byCategory) checkValue(entry.value, spec, label);
    else
      for (const category of CATEGORIES)
        checkValue(entry.value?.[category], spec, `${label}.${category}`);
  }
  return data;
}

export function loadSales() {
  const file = "sales.json";
  const data = readJson(join(rulesDir(), file));
  checkSources(data, file);
  checkKeys(data.rules, SALE_RULES, file);
  for (const [key, spec] of Object.entries(SALE_RULES)) {
    const { periods } = data.rules[key];
    if (!Array.isArray(periods) || periods.length === 0)
      throw new Error(`${file} ${key}: periods are required.`);
    periods.forEach((period, index) => {
      const label = `${file} ${key}[${index}]`;
      checkEntry(period, data.sources, label);
      checkValue(period.value, spec, label);
      const from = parseDay(period.from, `${label} from`);
      const last = index === periods.length - 1;
      if (last !== (period.to === null))
        throw new Error(`${label}: only the last period has to: null.`);
      if (index > 0) {
        const previous = parseDay(
          periods[index - 1].to,
          `${label} previous to`,
        );
        if (from - previous !== 86400000)
          throw new Error(`${label}: periods must follow each other.`);
      }
    });
  }
  return data;
}

const PERSONAL_BOX = /^\d[A-Z]{2}$/;
const BUSINESS_LINE = /^\d{3}$/;
const SOCIAL_BOX = /^DS[A-Z]{2}$/;

/** Boxes of the returns of one income year. Parts not published or not read are null. */
export function loadForms(year) {
  const file = `forms/${year}.json`;
  if (!fs.existsSync(join(rulesDir(), file)))
    throw new Error(
      `No forms file for ${year}. Never use the boxes of another year: they change meaning.`,
    );
  const data = readJson(join(rulesDir(), file));
  if (data.incomeYear !== year || data.filingYear !== year + 1)
    throw new Error(`${file}: incomeYear or filingYear is wrong.`);
  checkSources(data, file);
  const known = (part, label) => {
    if (!data.sources[part.source])
      throw new Error(`${file} ${label}: unknown source "${part.source}".`);
  };
  const boxes = (lines, pattern, size, label) => {
    for (const [key, value] of Object.entries(lines)) {
      const list = size === 1 ? [value] : value;
      if (
        !Array.isArray(list) ||
        list.length !== size ||
        !list.every((box) => pattern.test(box))
      )
        throw new Error(`${file} ${label}: invalid box for ${key}.`);
    }
  };
  const { personalReturn, businessReturn, socialSection } = data;
  if (personalReturn) {
    known(personalReturn, "personalReturn");
    const without = personalReturn.linesWithoutApprovedBody ?? {};
    boxes(personalReturn.lines, PERSONAL_BOX, 3, "lines");
    boxes(without, PERSONAL_BOX, 3, "linesWithoutApprovedBody");
    for (const key of Object.keys(without))
      if (!personalReturn.lines[key])
        throw new Error(`${file}: unknown line ${key}.`);
    const years = Object.values(personalReturn.priorLmnpDeficits);
    if (years.length !== 10 || years.some((y, i) => y !== year - 10 + i))
      throw new Error(
        `${file}: priorLmnpDeficits must cover the ten years before.`,
      );
    if (personalReturn.privateGainLine)
      known(personalReturn.privateGainLine, "privateGainLine");
  } else if (!data.note) throw new Error(`${file}: note is required.`);
  if (businessReturn) {
    known(businessReturn, "businessReturn");
    boxes(businessReturn.lines, BUSINESS_LINE, 1, "businessReturn");
  }
  if (socialSection) {
    known(socialSection, "socialSection");
    boxes(socialSection.lines, SOCIAL_BOX, 2, "socialSection");
  }
  if (data.businessReturnDeadline) {
    known(data.businessReturnDeadline, "businessReturnDeadline");
    parseDay(
      data.businessReturnDeadline.value,
      `${file} businessReturnDeadline`,
    );
  }
  return data;
}

export function loadPending() {
  const dir = join(rulesDir(), "pending");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => {
      const data = readJson(join(dir, name));
      const file = `pending/${name}`;
      checkSource(data.source, file);
      const { changes } = data;
      if (!["LF", "LFSS"].includes(data.act) || !Number.isInteger(data.year))
        throw new Error(`${file}: act and year are required.`);
      if (!Number.isInteger(data.earliestIncomeYear))
        throw new Error(`${file}: earliestIncomeYear is required.`);
      for (const kind of ["standard", "tourist"]) {
        const limit = changes?.dwellingDepreciation?.[kind];
        checkValue(limit?.maxRate, { type: RATE }, `${file} ${kind} maxRate`);
        checkValue(limit?.cap, { type: AMOUNT }, `${file} ${kind} cap`);
      }
      checkValue(
        changes.dwellingDepreciation.combinedCap,
        { type: AMOUNT },
        `${file} combinedCap`,
      );
      for (const key of ["newExcessLostFrom", "oldExcessUsableUntil"])
        if (!Number.isInteger(changes[key]))
          throw new Error(`${file}: ${key} is required.`);
      checkValue(
        changes.touristOldExcessShareOfProfit,
        { type: RATE },
        `${file} touristOldExcessShareOfProfit`,
      );
      return data;
    });
}

const describe = (entry, sources, value = entry.value) => ({
  value,
  unit: entry.unit,
  status: entry.status,
  url: sources[entry.source].url,
  checkedOn: sources[entry.source].checkedOn,
  ...(sources[entry.source].archivedCopy
    ? { archivedCopy: sources[entry.source].archivedCopy }
    : {}),
  ...(entry.note ? { note: entry.note } : {}),
});

/** Rules of one year for one category: { key: { value, url, status, ... } }. */
export const yearRules = (data, category) =>
  Object.fromEntries(
    Object.entries(data.rules).map(([key, entry]) => [
      key,
      describe(
        entry,
        data.sources,
        YEAR_RULES[key].byCategory && category
          ? entry.value[category]
          : entry.value,
      ),
    ]),
  );

/** Sale rules in force on a sale date ("YYYY-MM-DD"). */
export const saleRules = (data, saleDate) =>
  Object.fromEntries(
    Object.entries(data.rules).map(([key, rule]) => {
      const period = rule.periods.find(
        (p) => saleDate >= p.from && (p.to === null || saleDate <= p.to),
      );
      if (!period)
        throw new Error(`sales.json has no ${key} rule for ${saleDate}.`);
      return [key, describe({ ...rule, ...period }, data.sources)];
    }),
  );

const recheckKeys = (specs) =>
  Object.keys(specs).filter((key) => specs[key].recheck);
export const keysToRecheck = (category, withSale) => [
  ...recheckKeys(YEAR_RULES).filter(
    (key) =>
      key !== "shortTermUrssafThreshold" ||
      ["classified_tourist", "unclassified_tourist"].includes(category),
  ),
  ...(withSale ? recheckKeys(SALE_RULES) : []),
];
export const ruleSpec = (key) => YEAR_RULES[key] ?? SALE_RULES[key];

function main() {
  const command = process.argv[2];
  const year = (name) => {
    const value = Number(flag(name));
    if (!Number.isInteger(value))
      throw new Error(`${name} <year> is required.`);
    return value;
  };
  const category = flag("--category");
  if (!isMissing(category) && !CATEGORIES.includes(category))
    throw new Error(`--category must be one of ${CATEGORIES.join(", ")}.`);

  if (command === "check") {
    const files = availableYears().map(loadYear);
    const forms = availableYears().map(loadForms);
    const sales = loadSales();
    const toVerify = files.flatMap((data) =>
      Object.entries(data.rules)
        .filter(([, entry]) => entry.status === "to_verify")
        .map(([key]) => `${data.incomeYear} ${key}`),
    );
    for (const [key, rule] of Object.entries(sales.rules))
      if (rule.periods.some((p) => p.status === "to_verify"))
        toVerify.push(`sales ${key}`);
    return {
      valid: true,
      years: files.map((data) => data.incomeYear),
      openYears: files.filter((d) => !d.settled).map((d) => d.incomeYear),
      formsNotPublished: forms
        .filter((f) => !f.personalReturn)
        .map((f) => f.incomeYear),
      pendingActs: loadPending().map((p) => `${p.act} ${p.year} (${p.status})`),
      toVerify,
    };
  }
  if (command === "show") {
    const data = loadYear(year("--year"));
    return {
      incomeYear: data.incomeYear,
      settled: data.settled,
      rules: yearRules(data, category),
      // Not law: to report apart, as "if promulgated".
      pending: loadPending()
        .filter((p) => !data.settled || p.earliestIncomeYear <= data.incomeYear)
        .map(({ act, year: actYear, statusNote, startDateNote, ...p }) => ({
          act: `${act} ${actYear}`,
          statusNote,
          startDateNote,
          url: p.source.url,
          checkedOn: p.source.checkedOn,
          changes: p.changes,
          notModeled: p.notModeled,
        })),
    };
  }
  if (command === "compare") {
    const [from, to] = [year("--from"), year("--to")].map(loadYear);
    const changes = {};
    for (const key of Object.keys(YEAR_RULES)) {
      const [a, b] = [from.rules[key].value, to.rules[key].value];
      if (JSON.stringify(a) !== JSON.stringify(b))
        changes[key] = { [from.incomeYear]: a, [to.incomeYear]: b };
    }
    const formChanges = {};
    const [a, b] = [from, to].map(
      (d) => loadForms(d.incomeYear).personalReturn,
    );
    if (a && b)
      for (const key of new Set([
        ...Object.keys(a.lines),
        ...Object.keys(b.lines),
      ])) {
        const [x, y] = [a.lines[key] ?? null, b.lines[key] ?? null];
        if (JSON.stringify(x) !== JSON.stringify(y))
          formChanges[key] = { [from.incomeYear]: x, [to.incomeYear]: y };
      }
    return {
      from: from.incomeYear,
      to: to.incomeYear,
      changes,
      formChanges:
        a && b ? formChanges : "forms not published for one of the years",
    };
  }
  if (command === "forms") return loadForms(year("--year"));
  if (command === "checklist") {
    const data = loadYear(year("--year"));
    const chosen = category ?? "long_term";
    const today = new Date().toISOString().slice(0, 10);
    const all = {
      ...yearRules(data, chosen),
      ...saleRules(loadSales(), today),
    };
    const keys = keysToRecheck(chosen, process.argv.includes("--resale"));
    return {
      incomeYear: data.incomeYear,
      category: chosen,
      acts: [data.incomeYear, data.incomeYear + 1].flatMap((actYear) =>
        ["LF", "LFSS"].map((act) => ({
          act,
          year: actYear,
          status: null,
          lawNumber: null,
          publishedOn: null,
          url: `https://www.senat.fr/dossier-legislatif/${act === "LF" ? "pjlf" : "plfss"}${actYear}.html`,
        })),
      ),
      rechecked: Object.fromEntries(
        keys.map((key) => [
          key,
          {
            value: null,
            url: all[key].url,
            readFrom: null,
            fileValue: all[key].value,
          },
        ]),
      ),
    };
  }
  throw new Error(`Unknown command.\n${HELP}`);
}

const invoked =
  process.argv[1] &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
if (invoked) {
  if (process.argv.includes("--help")) process.stdout.write(HELP);
  else runMain(main);
}
