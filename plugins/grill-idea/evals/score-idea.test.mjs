import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { run } from "../skills/grill-idea/scripts/business-case.mjs";
import {
  CRITERIA,
  compare,
  example,
  format,
  readTrend,
  score,
} from "../skills/grill-idea/scripts/score-idea.mjs";

const script = fileURLToPath(
  new URL("../skills/grill-idea/scripts/score-idea.mjs", import.meta.url),
);
const evidence = "synthetic";
const flat = Array.from({ length: 24 }, () => 100);
const gates = {
  legal: "pass",
  harm: "pass",
  feasible: "pass",
  dependence: "pass",
};
const strong = {
  sector: "hard-tech",
  founderMoney: 50000,
  gates,
  demand: {
    strangersAsked: 40,
    strangersPaid: 12,
    strangersDeposits: 0,
    repeatUsers: 0,
    precedentPaid: true,
    evidence,
  },
  problem: {
    timesPerYear: 60,
    spentPerYear: 200,
    ourPricePerYear: 100,
    independentComplaints: 40,
    evidence,
  },
  differentiation: {
    provenAdvantages: 2,
    freeSubstituteCovers: 0.2,
    monthsToCopy: 18,
    evidence,
  },
  size: { yearlyGoal: 100000, reachableMarket: 20000000, evidence },
  feasibility: { prototype: 2, provenAtPrice: true, evidence },
  readiness: {
    habit: true,
    budget: true,
    technology: true,
    permission: true,
    trigger: true,
    evidence,
  },
  competition: {
    directCompetitors: 4,
    paidSubstitute: true,
    leaderShare: 0.3,
    leaderRating: 3.5,
    giantEntering: false,
    failedAttempts: 0,
    evidence,
  },
  interest: { monthly: flat, evidence },
  reach: {
    contactable: 500,
    channelAffordable: true,
    skillsCovered: 1,
    evidence,
  },
};
const scenario = (contribution, paybackMonth, cashNeed = 10000) => ({
  contribution,
  paybackMonth,
  cashNeed,
});
const goodCase = {
  evidence,
  results: {
    low: scenario(5, 20),
    base: scenario(20, 10),
    high: scenario(40, 5),
  },
};
const competition = (changes) =>
  score(
    { ...strong, competition: { ...strong.competition, ...changes } },
    goodCase,
  ).criteria.competition.mark;

describe("score-idea", () => {
  it("has weights that add up to 20, so the score is out of 100", () => {
    assert.equal(
      Object.values(CRITERIA).reduce((total, { weight }) => total + weight, 0),
      20,
    );
  });

  it("gives Go only to an idea proven on every side", () => {
    const result = score(strong, goodCase);
    assert.equal(result.verdict, "Go");
    assert.equal(result.confidence, "high");
    assert.equal(result.score, result.best);
  });

  it("counts an unknown at its worst, and shows how far it could go", () => {
    const result = score({ sector: "consumer" });
    assert.equal(result.score, 10 / 2 + 5);
    assert.ok(result.best >= 95);
    assert.equal(result.confidence, "low");
    assert.equal(result.verdict, "Test first");
  });

  it("ignores a fact without evidence", () => {
    const { criteria } = score(
      { ...strong, problem: { ...strong.problem, evidence: " " } },
      goodCase,
    );
    assert.equal(criteria.problem.mark, 1);
    assert.match(criteria.problem.remark, /no evidence/);
  });

  it("separates untested demand from refused demand", () => {
    const demand = (strangersAsked) =>
      score({
        ...strong,
        demand: {
          ...strong.demand,
          strangersAsked,
          strangersPaid: 0,
          precedentPaid: false,
        },
      }).criteria.demand;
    assert.deepEqual([demand(0).mark, demand(0).best], [1, 10]);
    assert.deepEqual([demand(50).mark, demand(50).best], [1, 1]);
  });

  it("never gives Go without payments, and never past a failed or open gate", () => {
    const unpaid = score(
      { ...strong, demand: { ...strong.demand, strangersPaid: 0 } },
      goodCase,
    );
    assert.equal(unpaid.verdict, "Test first");
    const legal = (value) =>
      score({ ...strong, gates: { ...gates, legal: value } }, goodCase).verdict;
    assert.equal(legal("fail"), "Pivot");
    assert.equal(legal("unknown"), "Test first");
  });

  it("does not reward an empty market nobody pays in", () => {
    const empty = competition({ directCompetitors: 0, paidSubstitute: false });
    const emptyButPaid = competition({ directCompetitors: 0 });
    const few = competition({ directCompetitors: 4 });
    const saturated = competition({
      directCompetitors: 80,
      leaderShare: 0.7,
      leaderRating: 4.7,
    });
    assert.ok(saturated < empty && empty < emptyButPaid && emptyButPaid < few);
  });

  it("rates size by the share needed, not by the size", () => {
    const size = (yearlyGoal, reachableMarket) =>
      score({ ...strong, size: { yearlyGoal, reachableMarket, evidence } })
        .criteria.size.mark;
    assert.equal(size(100000, 20000000), 10);
    assert.equal(size(100000, 300000), 2);
    assert.equal(size(100000, 0), 1);
  });

  it("tells a rise, a plateau, a fall and a fad apart", () => {
    const series = (before, after) => [
      ...Array.from({ length: 12 }, () => before),
      ...Array.from({ length: 12 }, () => after),
    ];
    assert.equal(readTrend(series(50, 100)).mark, 10);
    assert.equal(readTrend(flat).mark, 6);
    assert.ok(readTrend(series(100, 40)).mark < 3);
    const fad = [...flat];
    fad[18] = 900;
    assert.match(readTrend(fad).label, /fad/);
    assert.equal(readTrend(series(0, 0)).mark, 1);
  });

  it("corrects interest for the traffic of the whole site", () => {
    const half = [...flat.slice(0, 12), ...flat.slice(12).map((v) => v / 2)];
    assert.ok(readTrend(half).mark < 3);
    assert.equal(readTrend(half, half).mark, 6);
    assert.throws(
      () =>
        score({
          ...strong,
          interest: { monthly: flat, baseline: [...flat, 1], evidence },
        }),
      /same months/,
    );
  });

  it("does not count an assumption as a known fact", () => {
    const result = score(
      { ...strong, size: { ...strong.size, evidence: "goal [A]" } },
      goodCase,
    );
    assert.equal(result.criteria.size.mark, 10);
    assert.equal(result.known, 0.9);
    assert.match(result.criteria.size.remark, /assumption/);
  });

  it("caps readiness without a habit or a budget", () => {
    const readiness = { ...strong.readiness, habit: false };
    assert.equal(score({ ...strong, readiness }).criteria.readiness.mark, 4);
  });

  it("reads money and means from the business case", () => {
    const loses = {
      results: {
        low: scenario(-9, null),
        base: scenario(-5, null),
        high: scenario(-1, null),
      },
    };
    assert.equal(score(strong, loses).gates.money, "fail");
    const slow = {
      results: {
        low: scenario(1, null),
        base: scenario(2, null),
        high: scenario(3, null),
      },
    };
    assert.equal(score(strong, slow).gates.money, "fail");
    const hopeful = {
      results: {
        low: scenario(-9, null),
        base: scenario(-5, null),
        high: scenario(9, 3),
      },
    };
    assert.equal(score(strong, hopeful).gates.money, "unknown");
    const poor = score({ ...strong, founderMoney: 1000 }, goodCase);
    assert.equal(poor.gates.means, "fail");
    assert.equal(
      score({ ...strong, founderMoney: 5000 }, goodCase).gates.means,
      "unknown",
    );
  });

  it("keeps the range open when one side of a ratio is unknown", () => {
    const range = (key, changes) => {
      const { mark, best } = score({
        ...strong,
        [key]: { ...strong[key], ...changes },
      }).criteria[key];
      return [mark, best];
    };
    assert.deepEqual(range("size", { yearlyGoal: null }), [1, 10]);
    assert.deepEqual(range("size", { reachableMarket: null }), [1, 10]);
    assert.deepEqual(range("problem", { ourPricePerYear: null }), [6, 10]);
  });

  it("asks for payments, not repeat use, before Go", () => {
    const demand = { ...strong.demand, strangersPaid: 0, repeatUsers: 10 };
    const result = score({ ...strong, demand }, goodCase);
    assert.equal(result.verdict, "Test first");
    assert.match(result.reasons[0], /payments/);
  });

  it("reads demand against the number of people asked", () => {
    const demand = (strangersAsked, strangersPaid) => {
      const { mark, best } = score({
        ...strong,
        demand: {
          ...strong.demand,
          strangersAsked,
          strangersPaid,
          precedentPaid: false,
        },
      }).criteria.demand;
      return [mark, best];
    };
    assert.deepEqual(demand(20, 3), [8, 8]);
    assert.deepEqual(demand(5000, 3), [4, 4]);
    assert.deepEqual(demand(null, 0), [1, 10]);
    assert.deepEqual(demand(null, 3), [4, 8]);
    assert.deepEqual(demand(null, 500), [10, 10]);
    assert.deepEqual(demand(5000, null), [1, 10]);
  });

  it("never lowers demand because someone paid", () => {
    const mark = (strangersPaid) =>
      score({
        ...strong,
        demand: {
          ...strong.demand,
          strangersAsked: 1000,
          repeatUsers: 10,
          strangersPaid,
        },
      }).criteria.demand.mark;
    assert.deepEqual([0, 1, 5].map(mark), [6, 6, 8]);
  });

  it("does not give Go on assumptions", () => {
    const assume = (keys) =>
      score(
        {
          ...strong,
          ...Object.fromEntries(
            keys.map((key) => [key, { ...strong[key], evidence: "[A]" }]),
          ),
        },
        goodCase,
      );
    const all = Object.keys(CRITERIA).filter((key) => key !== "economics");
    assert.equal(assume(all).verdict, "Test first");
    assert.match(assume(all).reasons[0], /assumptions/);
    assert.equal(assume(["demand"]).verdict, "Test first");
    assert.equal(assume(["size"]).verdict, "Go");
  });

  it("compares the founder's money with the higher cash need", () => {
    const fast = {
      ...goodCase,
      results: { ...goodCase.results, base: scenario(20, 10, 200000) },
    };
    assert.equal(score(strong, fast).gates.means, "fail");
  });

  it("does not describe the leader of an empty market", () => {
    const { criteria } = score({
      ...strong,
      competition: {
        ...strong.competition,
        directCompetitors: 0,
        leaderShare: null,
        leaderRating: null,
      },
    });
    assert.deepEqual(
      [criteria.competition.mark, criteria.competition.best],
      [6, 6],
    );
    assert.ok(criteria.competition.known);
  });

  it("tells a season and a new subject from a fad", () => {
    const year = [10, 10, 10, 10, 10, 10, 10, 10, 12, 20, 45, 100];
    const long = [...year, ...year, ...year];
    for (let start = 0; start < 12; start += 1)
      assert.match(readTrend(long.slice(start, start + 24)).label, /stable/);
    // Zero from April to September, studied at the end of September.
    const winter = [30, 70, 100, 80, 60, 20, 0, 0, 0, 0, 0, 0];
    assert.match(readTrend([...winter, ...winter]).label, /stable/);
    const gone = [...flat.slice(0, 12), ...flat.slice(12).map(() => 0)];
    assert.equal(readTrend(gone).mark, 1);
    const fresh = [
      ...Array.from({ length: 13 }, () => 0),
      5,
      10,
      20,
      30,
      40,
      50,
      60,
      70,
      80,
      90,
      100,
    ];
    assert.match(readTrend(fresh).label, /new interest/);
  });

  it("learns nothing from a business case without customers or sources", () => {
    const scenarios = { low: {}, base: {}, high: {} };
    const sale = { price: 30 };
    const empty = score(strong, run({ sale, scenarios }));
    assert.equal(empty.gates.money, "unknown");
    assert.equal(empty.gates.means, "unknown");
    assert.ok(empty.criteria.economics.mark < 10);
    const business = { customersPerMonth: 5 };
    const known = (text) =>
      score(strong, run({ sale, business, scenarios, evidence: text })).criteria
        .economics.known;
    assert.equal(known(""), false);
    assert.equal(known("price list read today"), true);
  });

  it("ranks several ideas and says when the order is not settled", () => {
    const strongest = score({ ...strong, name: "A" }, goodCase);
    const twin = { ...strongest, name: "B", score: strongest.score - 3 };
    const unknown = score({ name: "C", sector: "consumer" });
    const table = compare([unknown, twin, strongest]);
    assert.match(table, /1\. A \| 2\. B \| 3\. C/);
    assert.match(table, /not settled: .* B, C could still match or beat A\./);
    const weak = { ...strongest, name: "D", score: 20, best: 30 };
    assert.doesNotMatch(compare([strongest, weak]), /not settled/);
    const banned = score({
      name: "E",
      sector: "consumer",
      gates: { legal: "fail" },
    });
    const stopped = { ...unknown, name: "F", verdict: "Stop" };
    assert.doesNotMatch(compare([unknown, banned, stopped]), /not settled/);
  });

  it("reads the files Windows PowerShell writes, and several ideas", () => {
    const folder = mkdtempSync(join(tmpdir(), "grill-idea-"));
    try {
      const text = JSON.stringify({ ...strong, name: "Été" });
      const files = ["utf8", "utf16le"].map((encoding) => {
        const file = join(folder, `${encoding}.json`);
        writeFileSync(file, `\uFEFF${text}`, encoding);
        return file;
      });
      const cli = (...args) =>
        spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
      for (const file of files) assert.match(cli(file).stdout, /Été/);
      assert.match(cli(...files).stdout, /\*\*Verdict\*\*/);
      assert.match(cli(...files, "--case", files[0]).stderr, /one --case/);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  it("limits confidence outside hard tech", () => {
    assert.equal(
      score({ ...strong, sector: "software" }, goodCase).confidence,
      "medium",
    );
  });

  it("stops an idea that cannot reach 50", () => {
    const weak = {
      sector: "consumer",
      gates,
      demand: {
        strangersAsked: 60,
        strangersPaid: 0,
        strangersDeposits: 0,
        repeatUsers: 0,
        precedentPaid: false,
        evidence,
      },
      problem: {
        timesPerYear: 1,
        spentPerYear: 0,
        ourPricePerYear: 100,
        independentComplaints: 0,
        evidence,
      },
      differentiation: {
        provenAdvantages: 0,
        freeSubstituteCovers: 0.9,
        monthsToCopy: 0,
        evidence,
      },
    };
    assert.equal(score(weak).verdict, "Stop");
  });

  it("rejects typos and wrong types", () => {
    const wrong = (changes, message) =>
      assert.throws(() => score({ ...strong, ...changes }), message);
    wrong({ sector: "toys" }, /sector/);
    wrong({ hype: 9 }, /unknown group/);
    wrong({ size: { market: 1, evidence } }, /unknown field/);
    wrong({ interest: { monthly: [1, 2], evidence } }, /24 monthly/);
    wrong({ competition: { leaderShare: 60, evidence } }, /fraction/);
    wrong({ gates: { legal: "ok" } }, /pass, fail or unknown/);
  });

  it("prints a table, an example it accepts, and fails without input", () => {
    assert.match(format(score(strong, goodCase)), /\| \*\*Total\*\* \|/);
    score(example());
    assert.equal(spawnSync(process.execPath, [script]).status, 1);
    assert.equal(spawnSync(process.execPath, [script, "--example"]).status, 0);
  });
});
