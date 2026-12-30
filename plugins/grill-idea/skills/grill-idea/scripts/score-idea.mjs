#!/usr/bin/env node
// Turns observed facts about an idea into ten marks, a score out of 100, a
// range for what is still unknown, and a verdict. Same facts, same score.
// Offline, no dependency; reads JSON files, writes nothing.
//
//   node score-idea.mjs --example                      print an input to fill
//   node score-idea.mjs facts.json                     print Markdown
//   node score-idea.mjs facts.json --case case.json    add business-case --json
//   node score-idea.mjs facts.json --json
//   node score-idea.mjs a.json b.json …                compare 2 to 5 ideas
//     (add one --case per idea, in the same order, or none)
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readJson } from "./business-case.mjs";

const clamp = (value) => Math.min(10, Math.max(1, Math.round(value)));
// steps: [[minimum, points], …] from the highest minimum down.
const step = (value, steps) =>
  steps.find(([minimum]) => value >= minimum)?.[1] ?? 0;
const sum = (values) => values.reduce((total, value) => total + value, 0);
const mean = (values) => sum(values) / values.length;
const median = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[half]
    : mean(sorted.slice(half - 1, half + 1));
};

// `baseline` is the traffic of the whole site over the same months: dividing by
// it removes the site's own rise or fall.
export function readTrend(series, baseline = null) {
  const monthly = baseline
    ? series.map((value, index) => value / Math.max(baseline[index], 1e-9))
    : series;
  const year = monthly.slice(-12);
  const before = monthly.slice(-24, -12);
  const middle = median(monthly);
  if (sum(year) === 0) return { mark: 1, label: "no measurable interest" };
  const recent = mean(monthly.slice(-3));
  const peak = Math.max(...monthly);
  // The same peak a year earlier or later is a season, not a fad.
  const top = monthly.indexOf(peak);
  const seasonal = [-13, -12, -11, 11, 12, 13].some(
    (shift) => monthly[top + shift] >= peak / 2,
  );
  if (!seasonal && peak >= 4 * middle && recent < peak / 2)
    return { mark: 2, label: "spike already fading (fad risk)" };
  if (mean(before) === 0) return { mark: 6, label: "new interest, unproven" };
  const growth = mean(year) / mean(before) - 1;
  const change = `${growth >= 0 ? "+" : ""}${Math.round(growth * 100)}% in a year`;
  if (growth >= 0.5) return { mark: 10, label: `rising fast, ${change}` };
  if (growth >= 0.15) return { mark: 8, label: `rising, ${change}` };
  if (growth > -0.15) return { mark: 6, label: `stable, ${change}` };
  return { mark: growth > -0.4 ? 3 : 1, label: `falling, ${change}` };
}

// Field types: count (>= 0), share (0..1), flag, series. `worst` and `best`
// stand in for a fact that is null, which gives the range of the score.
const count = (worst, best) => ({ type: "count", worst, best });
const share = (worst, best) => ({ type: "share", worst, best });
const flag = (best = true) => ({ type: "flag", worst: !best, best });

export const CRITERIA = {
  demand: {
    label: "Demand evidence",
    weight: 4,
    fields: {
      strangersAsked: count(Infinity, 10), // offered a real price, friends excluded
      strangersPaid: count(0, 100),
      strangersDeposits: count(0, 3), // or signed letters that state a price
      repeatUsers: count(0, 10), // came back unasked
      precedentPaid: flag(), // strangers already paid for a close precedent
    },
    // Nobody asked: unknown, not refused.
    unknown: (f) =>
      (f.strangersAsked ?? 0) < 10 &&
      !f.strangersPaid &&
      !f.strangersDeposits &&
      !f.repeatUsers,
    mark: (f) => {
      if (f.strangersPaid >= 100) return 10;
      const unpaid = f.repeatUsers >= 10 ? 6 : f.precedentPaid ? 3 : 1;
      // A handful out of thousands is a refusal by nearly everyone.
      const said = f.strangersPaid + f.strangersDeposits;
      if (said > 0 && said / f.strangersAsked < 0.005)
        return Math.max(4, unpaid);
      if (f.strangersPaid >= 10) return 10;
      if (f.strangersPaid >= 3) return 8;
      if (f.strangersPaid >= 1 || f.strangersDeposits >= 3) return 6;
      return unpaid;
    },
  },
  problem: {
    label: "Problem",
    weight: 3,
    fields: {
      timesPerYear: count(0, 52),
      spentPerYear: count(0, 1e9), // what the target pays today to cope
      ourPricePerYear: count(Infinity, 0),
      independentComplaints: count(0, 30), // distinct people, pages opened
    },
    mark: (f) =>
      step(f.timesPerYear, [
        [52, 3],
        [12, 2],
        [2, 1],
      ]) +
      step(f.spentPerYear / Math.max(f.ourPricePerYear, 0.01), [
        [1, 4],
        [0.3, 3],
        [0.01, 2],
      ]) +
      step(f.independentComplaints, [
        [30, 3],
        [10, 2],
        [3, 1],
      ]),
  },
  differentiation: {
    label: "Differentiation",
    weight: 3,
    fields: {
      provenAdvantages: count(0, 2), // buyers ask for it, no rival has it
      freeSubstituteCovers: share(1, 0), // part of the job done for free
      monthsToCopy: count(0, 12), // brand, data, patent, community included
    },
    mark: (f) =>
      f.provenAdvantages < 1
        ? 1
        : step(f.provenAdvantages, [
            [2, 4],
            [1, 3],
          ]) +
          (f.freeSubstituteCovers <= 0.3
            ? 3
            : f.freeSubstituteCovers <= 0.7
              ? 1
              : 0) +
          step(f.monthsToCopy, [
            [12, 3],
            [3, 1],
          ]),
  },
  economics: {
    label: "Unit economics",
    weight: 2,
    fields: {
      lowProfitPerCustomer: { type: "number", worst: -1, best: 1 },
      baseProfitPerCustomer: { type: "number", worst: -1, best: 1 },
      lowRecovered: flag(), // cash recovered within the horizon
      baseRecovered: flag(),
    },
    mark: (f) => {
      if (f.baseProfitPerCustomer <= 0) return 1;
      if (!f.baseRecovered) return 3;
      if (f.lowProfitPerCustomer <= 0) return 6;
      return f.lowRecovered ? 10 : 8;
    },
  },
  size: {
    label: "Market size",
    weight: 2,
    fields: {
      yearlyGoal: count(Infinity, 0), // revenue that makes the idea worth it
      reachableMarket: count(0, Infinity), // SAM per year, built bottom-up
    },
    mark: (f) => {
      if (f.reachableMarket === 0) return 1;
      const needed = f.yearlyGoal / f.reachableMarket;
      return needed <= 0.005
        ? 10
        : needed <= 0.02
          ? 8
          : needed <= 0.05
            ? 6
            : needed <= 0.15
              ? 4
              : needed <= 0.5
                ? 2
                : 1;
    },
  },
  feasibility: {
    label: "Feasibility",
    weight: 2,
    fields: {
      prototype: count(0, 3), // 0 none, 1 parts tested, 2 works, 3 used by others
      provenAtPrice: flag(), // someone sells the core function at this cost
      budgetCoverage: share(0, 1), // founder's money / cash needed, 1 = enough
    },
    mark: (f) =>
      step(f.prototype, [
        [3, 5],
        [2, 4],
        [1, 2],
      ]) +
      (f.provenAtPrice ? 2 : 0) +
      step(f.budgetCoverage, [
        [1, 3],
        [0.5, 1],
      ]),
  },
  readiness: {
    label: "Market readiness",
    weight: 1,
    fields: {
      habit: flag(),
      budget: flag(),
      technology: flag(),
      permission: flag(),
      trigger: flag(),
    },
    // Without a habit and a budget, the other checks do not make a market.
    mark: (f) => {
      const yes = 2 * sum(Object.values(f).map(Number));
      return f.habit && f.budget ? yes : Math.min(4, yes);
    },
  },
  competition: {
    label: "Room to compete",
    weight: 1,
    fields: {
      directCompetitors: count(60, 3),
      paidSubstitute: flag(), // people pay today for another way
      leaderShare: share(1, 0), // or its proxy
      leaderRating: { type: "rating", worst: 5, best: 3 }, // out of 5
      giantEntering: flag(false),
      failedAttempts: count(5, 0),
    },
    // Without a competitor there is no leader to describe.
    ignored: (f) =>
      f.directCompetitors === 0 ? ["leaderShare", "leaderRating"] : [],
    mark: (f) => {
      const crowd =
        f.directCompetitors === 0
          ? f.paidSubstitute
            ? 6
            : 2
          : f.directCompetitors <= 5
            ? 8
            : f.directCompetitors <= 15
              ? 6
              : f.directCompetitors <= 40
                ? 4
                : 2;
      return (
        crowd +
        (f.directCompetitors === 0
          ? 0
          : (f.leaderRating <= 3.8 ? 2 : f.leaderRating >= 4.5 ? -1 : 0) -
            (f.leaderShare >= 0.6 ? 3 : 0)) -
        (f.giantEntering ? 2 : 0) -
        (f.failedAttempts >= 3 ? 2 : 0)
      );
    },
  },
  interest: {
    label: "Interest over time",
    weight: 1,
    fields: {
      monthly: { type: "series", worst: null, best: null },
      baseline: { type: "series", optional: true, worst: null, best: null },
    },
    mark: (f) => readTrend(f.monthly, f.baseline).mark,
    note: (f) => readTrend(f.monthly, f.baseline).label,
  },
  reach: {
    label: "Reach, founder",
    weight: 1,
    fields: {
      contactable: count(0, 1000), // target people the founder can write to
      channelAffordable: flag(), // a test hit the maximum cost per customer
      skillsCovered: share(0, 1), // part of the needed skills already there
    },
    mark: (f) =>
      step(f.contactable, [
        [1000, 3],
        [100, 2],
        [10, 1],
      ]) +
      (f.channelAffordable ? 3 : 0) +
      4 * f.skillsCovered,
  },
};

export const GATES = [
  "legal",
  "harm",
  "feasible",
  "dependence",
  "money",
  "means",
];
const SECTORS = ["hard-tech", "consumer", "software", "service"];

function checkField(name, value, type) {
  if (value === null) return;
  const fail = (what) => {
    throw new Error(`${name} must be ${what}, or null if unknown`);
  };
  if (type === "flag") {
    if (typeof value !== "boolean") fail("true or false");
    return;
  }
  if (type === "series") {
    if (
      !Array.isArray(value) ||
      value.length < 24 ||
      !value.every((v) => Number.isFinite(v) && v >= 0)
    )
      fail("a list of at least 24 monthly values >= 0");
    return;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) fail("a number");
  if (type === "count" && value < 0) fail("a number >= 0");
  if (type === "share" && (value < 0 || value > 1))
    fail("a fraction between 0 and 1");
  if (type === "rating" && (value < 0 || value > 5)) fail("a rating out of 5");
}

function scoreCriterion(key, given) {
  const { label, weight, fields, mark, note, unknown, ignored } = CRITERIA[key];
  const { evidence = "", ...facts } = given;
  for (const name of Object.keys(facts)) {
    if (!Object.hasOwn(fields, name))
      throw new Error(`${key}.${name}: unknown field`);
    checkField(`${key}.${name}`, facts[name], fields[name].type);
  }
  // A fact without evidence is an opinion: it counts as unknown.
  const proven = typeof evidence === "string" && evidence.trim() !== "";
  const values = Object.fromEntries(
    Object.keys(fields).map((name) => [
      name,
      proven ? (facts[name] ?? null) : null,
    ]),
  );
  const skip = ignored?.(values) ?? [];
  const missing = Object.keys(fields).filter(
    (name) =>
      values[name] === null && !fields[name].optional && !skip.includes(name),
  );
  const assumed = proven && evidence.includes("[A]");
  if (values.baseline && values.baseline.length !== values.monthly?.length)
    throw new Error(`${key}.baseline must cover the same months as monthly`);
  const fill = (side) =>
    Object.fromEntries(
      Object.entries(values).map(([name, value]) => [
        name,
        value ?? fields[name][side],
      ]),
    );
  const blind = missing.length > 0 && "monthly" in fields;
  const untested = Boolean(unknown?.(values));
  const low = blind ? 1 : clamp(mark(fill("worst")));
  const high = blind || untested ? 10 : clamp(mark(fill("best")));
  const remarks = [
    !proven
      ? "no evidence given"
      : missing.length
        ? `unknown: ${missing.join(", ")}`
        : "",
    untested ? "not tested with strangers yet" : "",
    assumed ? "rests on an assumption" : "",
    note && !blind ? note(values) : "",
  ].filter(Boolean);
  return {
    label,
    weight,
    mark: low,
    best: high,
    assumed,
    known: missing.length === 0 && !untested && !assumed,
    points: (low * weight) / 2,
    evidence: proven ? evidence.trim() : "",
    remark: remarks.join("; "),
  };
}

function fromBusinessCase({ results, evidence } = {}) {
  const { low, base, high } = results ?? {};
  if (!low || !base || !high)
    throw new Error("--case needs the scenarios low, base and high");
  const earns = (scenario) =>
    scenario.contribution > 0 && scenario.paybackMonth !== null;
  // Without customers, recovering no cash costs nothing and proves nothing.
  const sells = base.plannedCustomers !== 0;
  const recovered = (scenario) =>
    scenario.plannedCustomers === 0 ? null : scenario.paybackMonth !== null;
  return {
    economics: {
      lowProfitPerCustomer: low.contribution,
      baseProfitPerCustomer: base.contribution,
      lowRecovered: recovered(low),
      baseRecovered: recovered(base),
      evidence: `business case: ${evidence?.trim() || "inputs without source [A]"}`,
    },
    money: !sells
      ? "unknown"
      : earns(base)
        ? "pass"
        : earns(high)
          ? "unknown"
          : "fail",
    // Selling faster can need more cash: customers cost before they pay back.
    cashNeed: sells ? Math.max(low.cashNeed, base.cashNeed) : null,
  };
}

export function score(input, businessCase) {
  const allowed = [
    "name",
    "sector",
    "founderMoney",
    "gates",
    ...Object.keys(CRITERIA),
  ];
  for (const key of Object.keys(input))
    if (!allowed.includes(key)) throw new Error(`unknown group "${key}"`);
  if (!SECTORS.includes(input.sector))
    throw new Error(`sector must be one of ${SECTORS.join(", ")}`);
  const money = input.founderMoney ?? null;
  checkField("founderMoney", money, "count");

  const facts = { ...input };
  const gates = Object.fromEntries(GATES.map((gate) => [gate, "unknown"]));
  for (const [gate, value] of Object.entries(input.gates ?? {})) {
    if (!GATES.includes(gate)) throw new Error(`unknown gate "${gate}"`);
    if (!["pass", "fail", "unknown"].includes(value))
      throw new Error(`gates.${gate} must be pass, fail or unknown`);
    gates[gate] = value;
  }
  if (businessCase) {
    const derived = fromBusinessCase(businessCase);
    facts.economics = derived.economics;
    gates.money = derived.money;
    if (money !== null && derived.cashNeed !== null) {
      const coverage =
        derived.cashNeed === 0 ? 1 : Math.min(1, money / derived.cashNeed);
      facts.feasibility = { ...facts.feasibility, budgetCoverage: coverage };
      // Below a third of the need, "pass" must be a named source of money.
      if (coverage >= 1) gates.means = "pass";
      else if (gates.means !== "pass")
        gates.means = coverage < 1 / 3 ? "fail" : "unknown";
    }
  }

  const criteria = Object.fromEntries(
    Object.keys(CRITERIA).map((key) => [
      key,
      scoreCriterion(key, facts[key] ?? {}),
    ]),
  );
  const rows = Object.values(criteria);
  const low = Math.round(sum(rows.map((row) => row.points)));
  const high = Math.round(sum(rows.map((row) => (row.best * row.weight) / 2)));
  const knownWeight =
    sum(rows.filter((r) => r.known).map((r) => r.weight)) / 20;

  const failed = GATES.filter((gate) => gates[gate] === "fail");
  const open = GATES.filter((gate) => gates[gate] === "unknown");
  // A known weakness here cannot be averaged away by the other criteria.
  const flaws = ["demand", "problem", "differentiation"].filter(
    (key) => criteria[key].best <= 3,
  );
  const { strangersPaid = 0, strangersDeposits = 0 } = facts.demand ?? {};
  const paid = strangersPaid >= 1 || strangersDeposits >= 3;
  // Go commits money: assumptions cannot carry it.
  const solid = knownWeight >= 0.5 && !criteria.demand.assumed;
  const reasons = [];
  let verdict;
  if (high < 50) {
    verdict = "Stop";
    reasons.push("below 50 even if every unknown turns out well");
  } else if (flaws.length === 3) {
    verdict = "Stop";
    reasons.push(
      "demand, problem and differentiation are all known to be weak",
    );
  } else if (failed.length) {
    verdict = "Pivot";
    reasons.push(`gate failed: ${failed.join(", ")}`);
  } else if (flaws.length === 2) {
    verdict = "Pivot";
    reasons.push(`known to be weak: ${flaws.join(", ")}`);
  } else if (
    low >= 75 &&
    criteria.demand.mark >= 6 &&
    paid &&
    solid &&
    !open.length
  ) {
    verdict = "Go";
    reasons.push("strong on facts, demand paid for, every gate passed");
  } else if (low >= 50 || high >= 75) {
    verdict = "Test first";
    reasons.push(
      criteria.demand.mark < 6 || !paid
        ? "demand not proven by payments"
        : solid
          ? "facts still missing"
          : "too much rests on assumptions",
    );
    if (open.length) reasons.push(`gate unknown: ${open.join(", ")}`);
  } else {
    verdict = "Pivot";
    reasons.push("too weak as it is, and the unknowns cannot lift it to 75");
  }

  // Experts could not tell good consumer and software ideas apart on paper.
  let confidence = knownWeight >= 0.8 ? 2 : knownWeight >= 0.5 ? 1 : 0;
  if (input.sector !== "hard-tech") confidence = Math.min(confidence, 1);
  const borderline = [
    ["score", low, 50],
    ["score", low, 75],
    ["best case", high, 50],
    ["best case", high, 75],
  ]
    .filter(([, value, limit]) => Math.abs(value - limit) <= 3)
    .map(([what, value, limit]) => `${what} ${value} is close to ${limit}`);

  const nextToLearn = Object.values(criteria)
    .filter((row) => row.best > row.mark)
    .toSorted(
      (a, b) => (b.best - b.mark) * b.weight - (a.best - a.mark) * a.weight,
    )
    .slice(0, 3)
    .map((row) => row.label);

  return {
    name: input.name ?? "Idea",
    score: low,
    best: high,
    verdict,
    reasons,
    confidence: ["low", "medium", "high"][confidence],
    borderline,
    known: knownWeight,
    gates,
    criteria,
    nextToLearn,
  };
}

const cell = (text) => String(text).replaceAll("|", "/").replace(/\s+/g, " ");
export function format(result) {
  const range =
    result.best > result.score
      ? ` (up to ${result.best} if the unknowns turn out well)`
      : "";
  return [
    `**${cell(result.name)}: ${result.verdict}** · ${result.score}/100${range} · confidence ${result.confidence}`,
    "",
    `Why: ${result.reasons.join("; ")}.${result.borderline.length ? ` Borderline: ${result.borderline.join(", ")}.` : ""}`,
    "",
    "| Criterion | Mark | Weight | Points | Evidence | Remark |",
    "| --- | ---: | ---: | ---: | --- | --- |",
    ...Object.values(result.criteria).map(
      (row) =>
        `| ${row.label} | ${row.mark}${row.best > row.mark ? `–${row.best}` : ""}/10 | ${row.weight} | ${row.points} | ${cell(row.evidence) || "none"} | ${row.remark} |`,
    ),
    `| **Total** | | 20 | **${result.score}** | | ${Math.round(result.known * 100)}% of the weight rests on known facts |`,
    "",
    `Gates: ${GATES.map((gate) => `${gate} ${result.gates[gate]}`).join(" · ")}`,
    "",
    `Learn first: ${result.nextToLearn.join(", ") || "nothing decisive is missing"}`,
  ].join("\n");
}

const ORDER = ["Go", "Test first", "Pivot", "Stop"];
// Ranks by verdict, then score, and says when the unknowns could change the order.
export function compare(results) {
  const ranked = results.toSorted(
    (a, b) =>
      ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict) || b.score - a.score,
  );
  // An unknown can still lift these above the first one; a failed gate cannot.
  const [first, ...others] = ranked;
  const open = others.filter(
    (result) =>
      result.best >= first.score - 5 &&
      result.verdict !== "Stop" &&
      !Object.values(result.gates).includes("fail"),
  );
  const range = (low, high) => (high > low ? `${low}–${high}` : `${low}`);
  const row = (label, show) => `| ${label} | ${ranked.map(show).join(" | ")} |`;
  return [
    row("", (r, index) => `${index + 1}. ${cell(r.name)}`),
    `| --- | ${ranked.map(() => "---:").join(" | ")} |`,
    row("**Verdict**", (r) => `**${r.verdict}**`),
    row("**Score**", (r) => `**${range(r.score, r.best)}**`),
    row("Confidence", (r) => r.confidence),
    ...Object.entries(CRITERIA).map(([key, { label, weight }]) =>
      row(`${label} (×${weight})`, ({ criteria }) =>
        range(criteria[key].mark, criteria[key].best),
      ),
    ),
    row(
      "Gates failed",
      (r) =>
        GATES.filter((gate) => r.gates[gate] === "fail").join(", ") || "none",
    ),
    row("Learn first", (r) => r.nextToLearn[0] ?? "nothing decisive"),
    row("Borderline", (r) => r.borderline.join(", ") || "no"),
    ...(open.length
      ? [
          "",
          `Order not settled: with what is unknown, ${open.map((r) => cell(r.name)).join(", ")} could still match or beat ${cell(first.name)}.`,
        ]
      : []),
  ].join("\n");
}

export function example() {
  return {
    name: "My idea",
    sector: "consumer",
    founderMoney: null,
    gates: Object.fromEntries(
      GATES.slice(0, 4).map((gate) => [gate, "unknown"]),
    ),
    ...Object.fromEntries(
      Object.entries(CRITERIA)
        .filter(([key]) => key !== "economics")
        .map(([key, { fields }]) => [
          key,
          {
            ...Object.fromEntries(
              Object.keys(fields).map((name) => [name, null]),
            ),
            evidence: "",
          },
        ]),
    ),
  };
}

function main(args) {
  if (args.includes("--example")) {
    console.log(JSON.stringify(example(), null, 2));
    return;
  }
  const files = [];
  const cases = [];
  let json = false;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--json") json = true;
    else if (args[index] === "--case") cases.push(args[(index += 1)]);
    else if (args[index].startsWith("--"))
      throw new Error(`unknown option ${args[index]}`);
    else files.push(args[index]);
  }
  if (!files.length || files.length > 5 || cases.includes(undefined))
    throw new Error(
      "usage: score-idea.mjs <facts.json> [--case case.json] [--json] | <a.json> <b.json> … (2 to 5) | --example",
    );
  if (cases.length && cases.length !== files.length)
    throw new Error("give one --case per idea, in the same order, or none");
  const results = files.map((file, index) =>
    score(readJson(file), cases.length ? readJson(cases[index]) : undefined),
  );
  const single = results.length === 1;
  if (json) console.log(JSON.stringify(single ? results[0] : results, null, 2));
  else console.log(single ? format(results[0]) : compare(results));
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`score-idea: ${error.message}`);
    process.exitCode = 1;
  }
}
