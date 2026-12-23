/** Proof that the law was checked: which rules apply to a year, and why. */
import {
  checkAge,
  isMissing,
  parseDay,
  requireOfficialUrl,
} from "./common.mjs";
import {
  availableYears,
  checkValue,
  keysToRecheck,
  loadPending,
  loadSales,
  loadYear,
  ruleSpec,
  saleRules,
  yearRules,
} from "./rules.mjs";

const ACT_STATUSES = [
  "in_force",
  "adopted_not_promulgated",
  "bill",
  "not_tabled",
];
const READ_FROM = ["page", "pdf", "search_extract"];

function checkActs(basis, year, checkedOn, pending) {
  const acts = [];
  for (const actYear of [year, year + 1])
    for (const name of ["LF", "LFSS"]) {
      const label = `${name} ${actYear}`;
      const matches = (basis.acts ?? []).filter(
        (a) => a?.act === name && a?.year === actYear,
      );
      if (matches.length !== 1)
        throw new Error(
          `legalBasis.acts must contain exactly one entry for ${label}.`,
        );
      const act = matches[0];
      if (!ACT_STATUSES.includes(act.status))
        throw new Error(
          `${label}: status must be one of ${ACT_STATUSES.join(", ")}.`,
        );
      if (act.status !== "not_tabled" || act.url) {
        const url = requireOfficialUrl(act.url, label);
        if (act.status === "in_force") {
          if (parseDay(act.publishedOn, `${label} publishedOn`) > checkedOn)
            throw new Error(`${label}: publishedOn is after checkedOn.`);
          // Légifrance blocks many agents: another official page must name the law.
          if (
            !url.hostname.endsWith("legifrance.gouv.fr") &&
            !/^\d{4}-\d+$/.test(act.lawNumber ?? "")
          )
            throw new Error(
              `${label}: outside Légifrance, give the lawNumber ("2026-103") shown on the page.`,
            );
        }
      }
      const file = pending.find((p) => p.act === name && p.year === actYear);
      if (file && act.status === "in_force") {
        if (typeof act.matchesPendingFile !== "boolean")
          throw new Error(
            `${label} is now published: compare it with the rules/pending file and set matchesPendingFile to true or false.`,
          );
        if (
          act.matchesPendingFile &&
          !Number.isInteger(act.appliesFromIncomeYear)
        )
          throw new Error(
            `${label}: read its entry into force and set appliesFromIncomeYear.`,
          );
      }
      acts.push({
        act: name,
        year: actYear,
        status: act.status,
        publishedOn: act.publishedOn ?? null,
        url: act.url ?? null,
        ...(file && act.status === "in_force"
          ? {
              matchesPendingFile: act.matchesPendingFile,
              appliesFromIncomeYear: act.appliesFromIncomeYear ?? null,
            }
          : {}),
      });
    }
  return acts;
}

/** Figures read again today win over the file; differences are reported. */
function recheck(basis, keys, current, legal) {
  const missing = keys.filter((key) => isMissing(basis.rechecked?.[key]));
  if (missing.length > 0)
    throw new Error(
      `legalBasis.rechecked is missing: ${missing.join(", ")}. Run "rules.mjs checklist" and read each page again.`,
    );
  const live = {};
  for (const key of keys) {
    const label = `legalBasis.rechecked.${key}`;
    const { value, url, readFrom } = basis.rechecked[key];
    requireOfficialUrl(url, label);
    if (!READ_FROM.includes(readFrom))
      throw new Error(`${label}.readFrom must be ${READ_FROM.join(", ")}.`);
    if (isMissing(value))
      throw new Error(`${label}.value: give the figure read on the page.`);
    checkValue(value, ruleSpec(key), label);
    if (readFrom === "search_extract") legal.notReadInFull.push(key);
    if (value !== current[key].value) {
      legal.ruleDifferences.push({
        rule: key,
        file: current[key].value,
        live: value,
        url,
      });
      live[key] = value;
    }
  }
  return live;
}

/**
 * Returns the legal status and a rulesFor(year, scenario) function.
 * saleDate is the "YYYY-MM-DD" of a planned or past sale, or null.
 */
export function buildLaw(input, category, saleDate) {
  const files = Object.fromEntries(
    availableYears().map((year) => [year, loadYear(year)]),
  );
  const target = files[input.taxYear] ?? loadYear(input.taxYear);
  const years = Object.keys(files).map(Number);
  const lastYear = Math.max(...years);
  const openYear = years.find((year) => !files[year].settled) ?? lastYear + 1;
  const pending = loadPending();
  const sale = saleDate ? saleRules(loadSales(), saleDate) : null;
  const lastUsedYear = saleDate
    ? Math.max(input.taxYear, Number(saleDate.slice(0, 4)))
    : input.taxYear;
  const legal = {
    verdict: "SETTLED_YEAR",
    checkedOn: target.sources[target.settledBySource]?.checkedOn ?? null,
    acts: [],
    pendingActs: [],
    ruleDifferences: [],
    notReadInFull: [],
    rulesToVerify: [],
  };
  const live = {};
  const enacted = [];
  let scenarios = [];
  let outdatedFrom = Infinity;

  if (!target.settled || lastUsedYear >= openYear) {
    if (input.confidenceInputs?.webVerified === false) {
      legal.verdict = "UNVERIFIED";
      legal.checkedOn = null;
      legal.pendingInFiles = pending.map(
        (p) => `${p.act} ${p.year}: ${p.statusNote}`,
      );
      scenarios = pending;
    } else {
      const basis = input.legalBasis;
      if (!basis || typeof basis !== "object")
        throw new Error(
          `Missing "legalBasis": the law for ${openYear} is still open. Check the acts and figures on official pages first (see --help).`,
        );
      const checkedOn = checkAge(basis.checkedOn, "legalBasis.checkedOn");
      legal.checkedOn = basis.checkedOn;
      legal.acts = checkActs(basis, openYear, checkedOn, pending);
      const openFile = files[openYear];
      const current = {
        ...(openFile ? yearRules(openFile, category) : {}),
        ...(sale ?? {}),
      };
      Object.assign(
        live,
        recheck(basis, keysToRecheck(category, Boolean(sale)), current, legal),
      );
      legal.pendingActs = legal.acts
        .filter((a) => a.status !== "in_force")
        .map((a) => `${a.act} ${a.year} (${a.status})`);
      legal.verdict =
        legal.pendingActs.length > 0 ? "PROVISIONAL" : "ENACTED_LAW_CHECKED";
      for (const file of pending) {
        const act = legal.acts.find(
          (a) => a.act === file.act && a.year === file.year,
        );
        if (act?.status !== "in_force") scenarios.push(file);
        else if (act.matchesPendingFile)
          enacted.push({
            ...file,
            earliestIncomeYear: act.appliesFromIncomeYear,
          });
        else outdatedFrom = Math.min(outdatedFrom, file.earliestIncomeYear);
      }
    }
  }

  const tourist = ["classified_tourist", "unclassified_tourist"].includes(
    category,
  );
  // The pending or new depreciation cap covers neither LMP nor exempt residences.
  const scope = { capApplies: !input.exemptManagedResidence };
  const rulesFor = (year, scenario = null) => {
    const source = files[year] ? year : lastYear;
    const figures = yearRules(files[source], category);
    const values = Object.fromEntries(
      Object.entries(figures).map(([key, entry]) => [key, entry.value]),
    );
    if (source >= openYear)
      for (const key of Object.keys(values))
        if (key in live) values[key] = live[key];
    const rules = {
      ...values,
      fromYear: source,
      cap: values.dwellingDepreciationCap,
      combinedCap: null,
      maxRate: values.dwellingDepreciationMaxRate,
      newExcessLost: !values.amortizationCarryforwardAllowed,
      oldExcessUsable: true,
      oldExcessShare: 1,
    };
    for (const { changes, earliestIncomeYear } of [
      ...enacted,
      ...(scenario ? [scenario] : []),
    ]) {
      if (!scope.capApplies) continue;
      if (year >= earliestIncomeYear) {
        const limit =
          changes.dwellingDepreciation[tourist ? "tourist" : "standard"];
        rules.cap = limit.cap;
        rules.combinedCap = changes.dwellingDepreciation.combinedCap;
        rules.maxRate = limit.maxRate;
      }
      if (year >= changes.newExcessLostFrom) {
        rules.newExcessLost = true;
        rules.oldExcessUsable = year <= changes.oldExcessUsableUntil;
        if (tourist)
          rules.oldExcessShare = changes.touristOldExcessShareOfProfit;
      }
    }
    return rules;
  };
  if (sale)
    for (const key of Object.keys(sale))
      if (key in live) sale[key] = { ...sale[key], value: live[key] };

  for (
    let year = input.taxYear;
    year <= Math.min(lastUsedYear, lastYear);
    year++
  )
    for (const [key, rule] of Object.entries(yearRules(files[year], category)))
      if (rule.status === "to_verify")
        legal.rulesToVerify.push(`${year} ${key} (${rule.url})`);

  return {
    legal,
    scope,
    rulesFor,
    sale: sale
      ? Object.fromEntries(Object.entries(sale).map(([k, v]) => [k, v.value]))
      : null,
    scenario: scenarios[0] ?? null,
    lastYear,
    outdatedFrom,
    figures: yearRules(target, category),
    openYear,
  };
}
