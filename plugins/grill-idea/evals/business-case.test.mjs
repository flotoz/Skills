import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { format, run } from "../skills/grill-idea/scripts/business-case.mjs";

const script = fileURLToPath(
  new URL("../skills/grill-idea/scripts/business-case.mjs", import.meta.url),
);
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 0.001, `${actual} != ${expected}`);
const base = (input) => run(input).results.base;

describe("business-case", () => {
  it("sizes the market bottom-up", () => {
    const result = base({
      market: {
        population: 1000000,
        qualifiedShare: 0.1,
        reachableShare: 0.2,
        captureShare: 0.05,
        annualValue: 50,
      },
    });
    near(result.tam, 5000000);
    near(result.sam, 1000000);
    near(result.som, 50000);
    assert.equal(result.capturedCustomers, 1000);
  });

  it("takes tax, fees, refunds and unit cost out of a sale", () => {
    const result = base({
      sale: { price: 120, unitCost: 40, refundRate: 0.1 },
      fees: {
        taxRate: 0.2,
        platformRate: 0.15,
        paymentRate: 0.02,
        paymentFixed: 0.25,
      },
    });
    // 100 * 0.9 - (15 + 2.4 + 0.25) - 40
    near(result.saleMargin, 32.35);
  });

  it("charges free users who never pay to those who do", () => {
    const result = base({
      free: {
        conversionRate: 0.02,
        costPerSignup: 1,
        costMonthly: 0.1,
        months: 5,
      },
    });
    near(result.acquisitionCost, 75);
  });

  it("keeps the service cost after a subscription stops", () => {
    const result = base({
      subscription: { price: 10, attachRate: 0.5, months: 6 },
      service: { costMonthly: 1, months: 24 },
    });
    near(result.lifetimeMargin, 6);
  });

  it("takes the goods sent each month out of a subscription", () => {
    const result = base({
      subscription: { price: 25, unitCost: 17, attachRate: 1, months: 4 },
    });
    near(result.lifetimeMargin, 32);
  });

  it("charges a yearly plan once a year, in advance", () => {
    const yearly = (months) =>
      base({
        subscription: { price: 40, everyMonths: 12, attachRate: 1, months },
        business: { customersPerMonth: 1, horizonMonths: 13 },
      });
    near(yearly(12).lifetimeMargin, 40);
    near(yearly(13).lifetimeMargin, 80);
    near(yearly(12).cashAtHorizon, 520);
    near(yearly(13).cashAtHorizon, 560);
  });

  it("never breaks even when each customer loses money", () => {
    const output = run({
      sale: { price: 10, unitCost: 20 },
      business: { upfront: 100, customersPerMonth: 1 },
    });
    assert.equal(output.results.base.breakEvenCustomers, null);
    assert.match(format(output), /break even over the horizon \| never/);
  });

  it("finds the cash need and the payback month", () => {
    const result = base({
      sale: { price: 100 },
      business: {
        upfront: 1000,
        fixedMonthly: 100,
        customersPerMonth: 3,
        horizonMonths: 12,
      },
    });
    near(result.cashNeed, 1000);
    assert.equal(result.paybackMonth, 5);
    near(result.cashAtHorizon, 1400);
    assert.equal(result.breakEvenCustomers, 22);
  });

  it("pays for the stock before the first sale", () => {
    const result = base({
      sale: { price: 100, unitCost: 40 },
      business: { upfront: 500, stockUnits: 50, customersPerMonth: 1 },
    });
    near(result.cashNeed, 2500);
    assert.equal(result.breakEvenCustomers, 42);
  });

  it("warns when the sales pace and the market disagree", () => {
    const market = { population: 1000, qualifiedShare: 1, reachableShare: 1 };
    const warnings = (captureShare) =>
      base({
        market: { ...market, captureShare },
        business: { customersPerMonth: 10 },
      }).warnings;
    assert.match(warnings(0.05)[0], /SOM holds 50/);
    assert.match(warnings(0.5)[0], /only 120 are planned/);
    assert.deepEqual(warnings(0.12), []);
  });

  it("refuses amounts that would vanish from the result", () => {
    assert.throws(() => run({ service: { costMonthly: 5 } }), /service.months/);
    assert.throws(
      () => run({ free: { conversionRate: 0.05, costMonthly: 2 } }),
      /free.months/,
    );
    assert.throws(() => run({ subscription: { price: 5 } }), /months/);
    assert.throws(() => run({ free: { costPerSignup: 2 } }), /nobody converts/);
    assert.match(base({ sale: { price: 9 } }).warnings[0], /customersPerMonth/);
  });

  it("lets the scenarios complete the shared inputs", () => {
    const { results } = run({
      free: { costPerSignup: 2 },
      subscription: { price: 5, attachRate: 1 },
      scenarios: {
        low: { free: { conversionRate: 0.01 }, subscription: { months: 3 } },
        base: { free: { conversionRate: 0.04 }, subscription: { months: 9 } },
      },
    });
    near(results.low.acquisitionCost, 200);
    near(results.base.lifetimeMargin, 45);
  });

  it("takes refunds out of a subscription", () => {
    const subscription = {
      price: 40,
      everyMonths: 12,
      attachRate: 1,
      months: 12,
    };
    near(
      base({ subscription: { ...subscription, refundRate: 0.3 } })
        .lifetimeMargin,
      28,
    );
    assert.throws(
      () => run({ sale: { refundRate: 0.3 }, subscription }),
      /sale.refundRate/,
    );
  });

  it("applies each scenario over the shared inputs", () => {
    const { results } = run({
      sale: { price: 100 },
      scenarios: { low: { sale: { price: 50 } }, high: {} },
    });
    near(results.low.saleMargin, 50);
    near(results.high.saleMargin, 100);
  });

  it("rejects typos, percentages above 1 and text", () => {
    assert.throws(() => run({ sale: { prices: 1 } }), /unknown field/);
    assert.throws(() => run({ sales: {} }), /unknown group/);
    assert.throws(() => run({ fees: { taxRate: 20 } }), /fraction/);
    assert.throws(() => run({ sale: { price: "10" } }), /number/);
    assert.throws(
      () => run({ scenarios: { low: { business: { horizonMonths: 0 } } } }),
      /at least 1/,
    );
  });

  it("prints an example its own parser accepts, and fails without input", () => {
    const example = spawnSync(process.execPath, [script, "--example"], {
      encoding: "utf8",
    });
    assert.equal(example.status, 0);
    run(JSON.parse(example.stdout));
    assert.equal(spawnSync(process.execPath, [script]).status, 1);
  });
});
