// Run with: node --test plugins/french-lmnp/evals/scripts.test.mjs
// Kept outside the skill folder, which ships alone. All amounts are synthetic.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const SKILL = join(
  dirname(fileURLToPath(import.meta.url)),
  "../skills/declare-optimize-french-lmnp",
);
const RULES_DIR = join(SKILL, "rules");
const run = (script, args) =>
  spawnSync(process.execPath, [join(SKILL, "scripts", script), ...args], {
    encoding: "utf8",
  });
const ok = (script, args) => {
  const result = run(script, args);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};
const fails = (script, args, pattern) => {
  const result = run(script, args);
  assert.equal(result.status, 1, `expected an error, got: ${result.stdout}`);
  assert.match(result.stderr, pattern);
};
const json = (value) => ["--json", JSON.stringify(value)];

// A long-term flat let since 1 January 2025; year 2025 is settled.
const facts = (over = {}) => ({
  taxYear: 2025,
  rentalCategory: "long_term",
  purchaseDate: "2025-01-01",
  rentalStartDate: "2025-01-01",
  annualReceipts: 11400,
  householdFurnishedReceipts: 11400,
  deductibleExpenses: 3800,
  tmi: 0.3,
  acquisitionPrice: 160000,
  landShare: 0.15,
  ...over,
});
const sim = (over, ...args) =>
  ok("simulate_lmnp.mjs", [...json(facts(over)), ...args]);
const simFails = (over, pattern, ...args) =>
  fails("simulate_lmnp.mjs", [...json(facts(over)), ...args], pattern);

const today = new Date().toISOString().slice(0, 10);
const AN = "https://www.assemblee-nationale.fr/dyn/17/dossiers/PLF_2027";
const acts = (lf2027 = { status: "adopted_not_promulgated", url: AN }) => [
  {
    act: "LF",
    year: 2026,
    status: "in_force",
    lawNumber: "2026-103",
    publishedOn: "2026-02-20",
    url: "https://www.senat.fr/dossier-legislatif/pjlf2026.html",
  },
  {
    act: "LFSS",
    year: 2026,
    status: "in_force",
    lawNumber: "2025-1403",
    publishedOn: "2025-12-31",
    url: "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000000000001",
  },
  { act: "LF", year: 2027, ...lf2027 },
  { act: "LFSS", year: 2027, status: "adopted_not_promulgated", url: AN },
];
const checklist = (...args) =>
  ok("rules.mjs", ["checklist", "--year", "2026", ...args]);
const basis = ({ lf2027, rechecked = {}, args = ["--resale"] } = {}) => ({
  checkedOn: today,
  acts: acts(lf2027),
  rechecked: {
    ...Object.fromEntries(
      Object.entries(checklist(...args).rechecked).map(([key, entry]) => [
        key,
        { value: entry.fileValue, url: entry.url, readFrom: "page" },
      ]),
    ),
    ...rechecked,
  },
});
const facts2026 = (over = {}) => ({
  taxYear: 2026,
  purchaseDate: "2026-01-01",
  rentalStartDate: "2026-01-01",
  legalBasis: basis(),
  ...over,
});
const FUTURE_SALE = { saleDate: "2036-01-01", estimatedSalePrice: 220000 };

const temp = mkdtempSync(join(tmpdir(), "lmnp-rules-"));
after(() => rmSync(temp, { recursive: true, force: true }));
const editedRules = (name, file, edit) => {
  const dir = join(temp, name);
  cpSync(RULES_DIR, dir, { recursive: true });
  const path = join(dir, file);
  const data = JSON.parse(readFileSync(path, "utf8"));
  edit(data);
  writeFileSync(path, JSON.stringify(data));
  return ["--rules-dir", dir];
};

describe("rules files", () => {
  it("are valid, one per income year, with a dated official source", () => {
    const out = ok("rules.mjs", ["check"]);
    assert.equal(out.valid, true);
    assert.deepEqual(out.years, [2020, 2021, 2022, 2023, 2024, 2025, 2026]);
    assert.ok(readdirSync(join(RULES_DIR, "pending")).length > 0);
  });

  it("hold the figures of each year", () => {
    const value = (year, key, category = "long_term") => {
      const { rules } = ok("rules.mjs", [
        "show",
        "--year",
        String(year),
        "--category",
        category,
      ]);
      return rules[key].value;
    };
    assert.equal(value(2022, "microBicCeiling"), 72600);
    assert.equal(value(2022, "microBicCeiling", "classified_tourist"), 176200);
    assert.equal(value(2024, "microBicAllowanceRate", "chambre_hotes"), 0.71);
    assert.equal(value(2025, "microBicCeiling", "unclassified_tourist"), 15000);
    assert.equal(value(2024, "socialContribRate"), 0.172);
    assert.equal(value(2025, "socialContribRate"), 0.186);
    assert.equal(value(2026, "microBicCeiling"), 83600);
  });

  it("never borrow another year", () => {
    fails("rules.mjs", ["show", "--year", "2031"], /No rules file for 2031/);
    simFails({ taxYear: 2031 }, /No rules file for 2031/);
  });

  it("show what changed between two years", () => {
    const { changes } = ok("rules.mjs", [
      "compare",
      "--from",
      "2024",
      "--to",
      "2025",
    ]);
    assert.ok("microBicCeiling" in changes);
    assert.ok("socialContribRate" in changes);
    assert.ok(!("lmpReceiptThreshold" in changes));
  });

  it("reject an undated, unofficial or malformed value", () => {
    for (const [name, edit, pattern] of [
      [
        "blog",
        (d) => {
          Object.values(d.sources)[0].url = "https://blog.example.com/lmnp";
        },
        /official/,
      ],
      [
        "undated",
        (d) => {
          delete Object.values(d.sources)[0].checkedOn;
        },
        /checkedOn/,
      ],
      [
        "missing",
        (d) => {
          delete d.rules.socialContribRate;
        },
        /socialContribRate/,
      ],
      [
        "percent",
        (d) => {
          d.rules.socialContribRate.value = 18.6;
        },
        /socialContribRate/,
      ],
    ]) {
      const dir = editedRules(name, "2025.json", edit);
      fails("rules.mjs", ["check", ...dir], pattern);
      simFails({}, pattern, ...dir);
    }
  });
});

describe("law check", () => {
  it("is not needed for a settled year, and required for an open one", () => {
    assert.equal(sim().legalStatus.verdict, "SETTLED_YEAR");
    simFails(facts2026({ legalBasis: undefined }), /legalBasis/);
    const out = sim(facts2026({ legalBasis: basis({ args: [] }) }));
    assert.equal(out.legalStatus.verdict, "PROVISIONAL");
  });

  it("accepts the parliament file only with the law number and date", () => {
    const legalBasis = basis();
    delete legalBasis.acts[0].lawNumber;
    simFails(facts2026({ legalBasis }), /lawNumber/);
  });

  it("asks for each figure to be read again and prefers the live value", () => {
    const missing = basis();
    delete missing.rechecked.socialContribRate;
    simFails(facts2026({ legalBasis: missing }), /socialContribRate/);

    const out = sim(
      facts2026({
        legalBasis: basis({
          rechecked: {
            socialContribRate: {
              value: 0.2,
              url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2329",
              readFrom: "search_extract",
            },
          },
        }),
      }),
    );
    assert.equal(out.microBic.socialContributions, 1140);
    assert.equal(out.legalStatus.ruleDifferences.length, 1);
    assert.deepEqual(out.legalStatus.notReadInFull, ["socialContribRate"]);
  });

  it("refuses an old check and marks an offline run", () => {
    const legalBasis = { ...basis(), checkedOn: "2026-01-02" };
    simFails(facts2026({ legalBasis }), /older than 7 days/);
    const offline = sim(
      facts2026({
        legalBasis: undefined,
        confidenceInputs: { webVerified: false },
      }),
    );
    assert.equal(offline.legalStatus.verdict, "UNVERIFIED");
    assert.ok(offline.confidence.score <= 60);
  });
});

describe("annual comparison", () => {
  it("compares both regimes and counts the CSG deducted the next year", () => {
    const out = sim();
    assert.equal(out.microBic.taxableBase, 5700);
    assert.equal(out.microBic.totalTax, 2770.2);
    assert.equal(out.microBic.deductibleCsgSavingNextYear, 116.28);
    assert.equal(out.regimeReel.taxableBase, 3066.67);
    // 1,279.80 EUR less tax, 53.72 EUR less CSG saving.
    assert.equal(out.comparison.annualGainReelVsMicro, 1226.08);
    assert.equal(out.comparison.recommendedRegime, "REGIME_REEL");
  });

  it("uses the rules of the year asked", () => {
    assert.equal(
      sim({
        taxYear: 2024,
        purchaseDate: "2024-01-01",
        rentalStartDate: "2024-01-01",
      }).microBic.socialContributions,
      980.4,
    );
  });

  it("calls a small gap too close to call", () => {
    const out = sim({ deductibleExpenses: 1300 });
    assert.ok(Math.abs(out.comparison.annualGainReelVsMicro) < 100);
    assert.equal(out.comparison.recommendedRegime, "TOO_CLOSE_TO_CALL");
  });

  it("names no winner while micro eligibility or status is unknown", () => {
    const existing = {
      purchaseDate: "2020-01-01",
      rentalStartDate: "2020-01-01",
      history: { regimeUsed: "micro" },
    };
    const eligibility = sim(existing);
    assert.equal(eligibility.microBic.eligible, null);
    assert.equal(
      eligibility.comparison.recommendedRegime,
      "UNRESOLVED_MICRO_ELIGIBILITY",
    );
    const status = sim({
      annualReceipts: 28000,
      householdFurnishedReceipts: 28000,
    });
    assert.equal(status.status, "UNKNOWN_LMP_CHECK_OTHER_INCOME");
    assert.equal(status.comparison.recommendedRegime, "UNRESOLVED_STATUS");
    assert.equal(status.comparison.ifLmnp, "MICRO_BIC");
    assert.ok(status.confidence.score <= 60);
  });

  it("tests micro eligibility on the two previous years", () => {
    const eligible = (receiptsNMinus1, receiptsNMinus2) =>
      sim({
        rentalCategory: "unclassified_tourist",
        purchaseDate: "2020-01-01",
        rentalStartDate: "2020-01-01",
        history: { regimeUsed: "micro" },
        annualReceipts: 20000,
        householdFurnishedReceipts: 20000,
        receiptsNMinus1,
        receiptsNMinus2,
      });
    assert.equal(eligible(14000, 20000).microBic.eligible, true);
    assert.equal(eligible(20000, 0).microBic.eligible, true);
    assert.equal(
      eligible(20000, 16000).comparison.recommendedRegime,
      "REGIME_REEL_MANDATORY",
    );
  });

  it("requires the facts that change the result", () => {
    for (const key of [
      "householdFurnishedReceipts",
      "purchaseDate",
      "acquisitionPrice",
      "landShare",
      "rentalCategory",
    ])
      simFails({ [key]: undefined }, new RegExp(key));
    simFails({ rentalCategory: "airbnb" }, /rentalCategory/);
    simFails({ acquisitionFeesMode: "expense" }, /acquisitionFeesMode/);
    simFails({ acquisitionPrice: 0 }, /acquisitionPrice/);
    simFails({ tmi: 30 }, /tmi/);
    simFails({ purchaseDate: "2026-02-30" }, /purchaseDate/);
    simFails({ rentalStartDate: "2024-01-01" }, /rentalStartDate/);
  });

  it("requires the past of an existing rental and uses it", () => {
    const existing = {
      purchaseDate: "2020-01-01",
      rentalStartDate: "2020-01-01",
      receiptsNMinus1: 11400,
      receiptsNMinus2: 11400,
    };
    simFails(existing, /history/);
    const reel = (history) =>
      sim({ ...existing, history: { regimeUsed: "reel", ...history } });
    simFails(
      { ...existing, history: { regimeUsed: "reel" } },
      /history\.immovableDepreciationDeducted/,
    );
    const none = {
      immovableDepreciationDeducted: { building: 0, works: 0 },
      deferredDepreciation: { building: 0, works: 0, furniture: 0 },
      deficits: [],
    };
    assert.equal(reel(none).regimeReel.taxableBase, 3066.67);
    assert.equal(
      reel({
        ...none,
        deferredDepreciation: { building: 1000, works: 0, furniture: 0 },
        deficits: [
          { year: 2014, amount: 5000 },
          { year: 2020, amount: 500 },
        ],
      }).regimeReel.taxableBase,
      1566.67,
    );
  });

  it("stops depreciating an asset at the end of its life", () => {
    const out = sim({
      purchaseDate: "2016-01-01",
      rentalStartDate: "2016-01-01",
      receiptsNMinus1: 11400,
      receiptsNMinus2: 11400,
      history: { regimeUsed: "micro" },
      furnitureValue: 7000,
      furnitureAmortizationYears: 7,
    });
    assert.equal(out.regimeReel.depreciation.furniture, 0);
    assert.equal(out.regimeReel.depreciation.building, 4533.33);
  });

  it("offers a qualification without any simulation", () => {
    const out = sim({
      mode: "qualification",
      tmi: undefined,
      deductibleExpenses: undefined,
      acquisitionPrice: undefined,
      landShare: undefined,
      annualReceipts: 26000,
      householdFurnishedReceipts: 26000,
      rentalCategory: "unclassified_tourist",
      otherHouseholdEarnedIncome: 18000,
    });
    assert.equal(out.status, "LMP");
    assert.equal(out.microBic.eligible, true);
    assert.equal(out.comparison, undefined);
  });
});

describe("LMP status", () => {
  it("adds up every furnished rental of the household", () => {
    const out = sim({
      householdFurnishedReceipts: 30000,
      otherHouseholdEarnedIncome: 20000,
      receiptsNMinus1: 18600,
      receiptsNMinus2: 18600,
      ssiEstimatedRate: 0.4,
    });
    assert.equal(out.status, "LMP");
    assert.equal(out.statusChecks.effectiveSocialRateUsed, 0.4);
    simFails(
      { householdFurnishedReceipts: 5000 },
      /householdFurnishedReceipts/,
    );
  });

  it("prorates the creation year in days from the purchase, not the lease", () => {
    // 184 days from 1 July: 12,000 x 365 / 184 = 23,804.35.
    const creation = {
      purchaseDate: "2025-07-01",
      rentalStartDate: "2025-10-01",
      annualReceipts: 12000,
      householdFurnishedReceipts: 12000,
      otherHouseholdEarnedIncome: 50000,
    };
    const out = sim(creation);
    assert.equal(out.statusChecks.householdReceiptsForLmp, 23804.35);
    // 92 days of use for the first depreciation.
    assert.equal(out.regimeReel.depreciation.building, 1142.65);
    const owned = sim({
      ...creation,
      purchaseDate: "2017-01-15",
      depreciationPropertyBase: 190000,
    });
    assert.equal(owned.statusChecks.householdReceiptsForLmp, 12000);
  });

  it("asks for the market value when the home was owned before", () => {
    simFails({ purchaseDate: "2017-01-15" }, /depreciationPropertyBase/);
  });

  it("refuses URSSAF totals without a rate, and any LMP resale", () => {
    const lmp = {
      annualReceipts: 40000,
      householdFurnishedReceipts: 40000,
      otherHouseholdEarnedIncome: 20000,
    };
    simFails(lmp, /ssiEstimatedRate/);
    const { resaleImpact } = sim({
      ...lmp,
      ssiEstimatedRate: 0.4,
      resale: { saleDate: "2025-12-31", estimatedSalePrice: 200000 },
    });
    assert.equal(resaleImpact.withheld, true);
    assert.equal(resaleImpact.recommendedRegime, undefined);
  });
});

describe("resale", () => {
  const past = {
    taxYear: 2020,
    purchaseDate: "2020-01-01",
    rentalStartDate: "2020-01-01",
  };

  it("applies the rules of each year and of the sale date", () => {
    const { resaleImpact } = sim({
      ...past,
      resale: { saleDate: "2025-12-31", estimatedSalePrice: 300000 },
    });
    assert.deepEqual(
      resaleImpact.years.map((y) => [y.year, y.socialRate]),
      [
        [2020, 0.172],
        [2021, 0.172],
        [2022, 0.172],
        [2023, 0.172],
        [2024, 0.172],
        [2025, 0.186],
      ],
    );
    assert.equal(resaleImpact.depreciationReintegrated, true);
    // Sold on the eve of the sixth year: five full years, but more than five.
    assert.equal(resaleImpact.fullHoldingYears, 5);
    assert.equal(resaleImpact.holdingAllowances.irAllowance, 0);
    const before = sim({
      ...past,
      resale: { saleDate: "2025-02-14", estimatedSalePrice: 300000 },
    }).resaleImpact;
    assert.equal(before.depreciationReintegrated, false);
    assert.equal(before.capitalGainTax.micro, before.capitalGainTax.reel);
  });

  it("reintegrates the building only and nets the actual works", () => {
    const resale = (worksValue) =>
      sim({
        ...past,
        worksValue,
        worksAmortizationYears: 10,
        annualReceipts: 20000,
        householdFurnishedReceipts: 20000,
        resale: { saleDate: "2025-12-31", estimatedSalePrice: 300000 },
      }).resaleImpact;
    const flat = resale(20000);
    // 6 x 4,533.33 of building; the 24,000 flat amount beats the works.
    assert.equal(flat.buildingDepreciationReintegrated, 27200);
    assert.equal(flat.worksCounted.reel, 24000);
    // 60,000 of works less 6 x 6,000 of depreciation.
    const actual = resale(60000);
    assert.equal(actual.worksCounted.micro, 60000);
    assert.equal(actual.worksCounted.reel, 24000);
    assert.equal(resale(100000).worksCounted.reel, 40000);
  });

  it("counts the surtax with its scale", () => {
    const { resaleImpact } = sim({
      ...past,
      resale: { saleDate: "2025-12-31", estimatedSalePrice: 300000 },
    });
    // 300,000 - (160,000 + 12,000 + 24,000) = 104,000: 3 % - 10 % of 6,000.
    assert.equal(resaleImpact.surtax.micro, 2520);
    assert.equal(resaleImpact.capitalGainTax.micro, 40168);
  });

  it("does not count a partial first year as a full holding year", () => {
    const { resaleImpact } = sim({
      ...past,
      purchaseDate: "2020-10-01",
      rentalStartDate: "2020-10-01",
      annualReceipts: 2850,
      householdFurnishedReceipts: 2850,
      deductibleExpenses: 950,
      normalYear: { receipts: 11400, deductibleExpenses: 3800 },
      resale: { saleDate: "2025-09-30", estimatedSalePrice: 200000 },
    });
    assert.equal(resaleImpact.fullHoldingYears, 4);
    assert.equal(resaleImpact.worksCounted.micro, 0);
    assert.equal(resaleImpact.years[1].receipts, 11400);
  });

  it("requires normal-year amounts after a partial year", () => {
    simFails(
      {
        ...past,
        rentalStartDate: "2020-10-01",
        resale: { saleDate: "2025-12-31", estimatedSalePrice: 200000 },
      },
      /normalYear/,
    );
  });

  it("says when micro-BIC will not last", () => {
    const { resaleImpact } = sim({
      rentalCategory: "unclassified_tourist",
      taxYear: 2022,
      purchaseDate: "2022-01-01",
      rentalStartDate: "2022-01-01",
      annualReceipts: 20000,
      householdFurnishedReceipts: 20000,
      resale: { saleDate: "2025-12-31", estimatedSalePrice: 200000 },
    });
    assert.equal(resaleImpact.recommendedRegime, "MICRO_BIC_NOT_SUSTAINABLE");
    assert.equal(resaleImpact.firstYearWithoutMicro, 2025);
  });
});

describe("pending law", () => {
  const rental = (over) => facts2026({ resale: FUTURE_SALE, ...over });

  it("is shown apart and never mixed with the law in force", () => {
    const { resaleImpact } = sim(rental());
    const scenario = resaleImpact.ifPendingLawPasses;
    assert.equal(scenario.act, "LF 2027");
    assert.ok(scenario.netGainReelVsMicro < resaleImpact.netGainReelVsMicro);
    assert.equal(resaleImpact.years[1].dwellingCap, null);
  });

  it("gives no winner when it would change the result", () => {
    const { resaleImpact } = sim(
      rental({
        acquisitionPrice: 600000,
        annualReceipts: 22900,
        householdFurnishedReceipts: 22900,
        deductibleExpenses: 1000,
        resale: { saleDate: "2036-01-01", estimatedSalePrice: 600000 },
        tmi: 0.41,
      }),
    );
    assert.equal(resaleImpact.lawInForceResult, "REGIME_REEL");
    assert.equal(resaleImpact.ifPendingLawPasses.result, "MICRO_BIC");
    assert.equal(resaleImpact.recommendedRegime, "UNRESOLVED_PENDING_LAW");
  });

  it("caps the dwelling only, never the furniture", () => {
    const out = sim(
      rental({
        acquisitionPrice: 600000,
        furnitureValue: 14000,
        annualReceipts: 22900,
        householdFurnishedReceipts: 22900,
      }),
    );
    const year = out.resaleImpact.ifPendingLawPasses.years[1];
    assert.equal(year.depreciation.building, 10000);
    assert.equal(year.depreciation.furniture, 2000);
  });

  it("asks whether the published act matches the file once it is in force", () => {
    const inForce = {
      status: "in_force",
      lawNumber: "2026-9999",
      publishedOn: today,
      url: "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000000000002",
    };
    const withAct = (over) =>
      rental({ legalBasis: basis({ lf2027: { ...inForce, ...over } }) });
    simFails(withAct({}), /matchesPendingFile/);
    simFails(withAct({ matchesPendingFile: true }), /appliesFromIncomeYear/);
    const applied = sim(
      withAct({ matchesPendingFile: true, appliesFromIncomeYear: 2027 }),
    ).resaleImpact;
    assert.equal(applied.years[0].dwellingCap, null);
    assert.equal(applied.years[1].dwellingCap, 10000);
    assert.equal(applied.ifPendingLawPasses, undefined);
    const changed = sim(withAct({ matchesPendingFile: false })).resaleImpact;
    assert.equal(changed.withheld, true);
  });
});

describe("unfurnished comparison", () => {
  it("uses its own social rate and keeps the interest deficit", () => {
    const profit = sim({ compareUnfurnished: true }).unfurnishedComparison;
    assert.equal(profit.reelFoncier.totalTax, 3587.2);
    const deficit = {
      compareUnfurnished: true,
      annualReceipts: 8000,
      householdFurnishedReceipts: 8000,
      deductibleExpenses: 12000,
    };
    simFails(deficit, /loanInterest/);
    const { reelFoncier } = sim({
      ...deficit,
      loanInterest: 9000,
    }).unfurnishedComparison;
    assert.equal(reelFoncier.deficitOffsetAgainstGeneralIncome, 3000);
    assert.equal(reelFoncier.deficitCarryforward10Years, 1000);
  });
});

const item = (over) => ({
  id: "x",
  date: "2025-02-01",
  supplier: "Shop A",
  description: "item",
  amountTtc: 120,
  amountHt: 100,
  kind: "recurring_charge",
  ...over,
});
const invoices = (items) =>
  json({
    taxYear: 2025,
    activityStartDate: "2025-01-01",
    items: items.map((over, index) => item({ id: `i${index}`, ...over })),
  });
const classify = (...items) => ok("classify_expenses.mjs", invoices(items));

describe("classify_expenses", () => {
  it("removes only a repeated number from the same supplier", () => {
    const out = classify(
      { invoiceNumber: "001" },
      { invoiceNumber: "001", supplier: "Shop B", amountTtc: 300 },
      { invoiceNumber: "002" },
      { invoiceNumber: "001", supplier: " shop a " },
    );
    assert.equal(out.duplicatesRemoved.length, 1);
    assert.equal(out.totalsTtc.deductibleExpenses, 540);
  });

  it("flags possible duplicates instead of removing them", () => {
    const noNumber = classify({}, {});
    assert.equal(noNumber.duplicatesRemoved.length, 0);
    assert.equal(noNumber.flaggedForUserConfirmation.length, 1);
    const otherAmount = classify(
      { invoiceNumber: "001" },
      { invoiceNumber: "001", amountTtc: 200 },
    );
    assert.equal(otherAmount.flaggedForUserConfirmation.length, 1);
  });

  it("rejects unknown kinds, bad dates and bad amounts", () => {
    for (const [over, pattern] of [
      [{ kind: "initial_furnishings" }, /kind/],
      [{ date: "2025-02-30" }, /date/],
      [{ amountTtc: "120" }, /amountTtc/],
      [{ amountTtc: -5 }, /amountTtc/],
      [{ amountHt: 200 }, /amountHt/],
      [{ amountHt: undefined, vatRate: 20 }, /vatRate/],
      [{ supplier: "" }, /supplier/],
    ])
      fails("classify_expenses.mjs", invoices([over]), pattern);
  });

  it("takes the unit threshold from the year file", () => {
    assert.equal(classify({}).unitThresholdHt, 500);
  });

  it("capitalizes a full renewal above the threshold in total", () => {
    const many = Array.from({ length: 3 }, (_, index) => ({
      kind: "full_renewal",
      amountTtc: 360,
      amountHt: 300,
      invoiceNumber: `R${index}`,
    }));
    assert.equal(classify(...many).totalsTtc.capitalizedAssets, 1080);
    assert.equal(classify(many[0]).totalsTtc.deductibleExpenses, 360);
  });

  it("holds back a batch that a doubtful item could tip over", () => {
    const furnishing = { kind: "initial_furnishing", amountTtc: 480 };
    const out = classify(
      { ...furnishing, amountHt: 400, invoiceNumber: "1" },
      {
        ...furnishing,
        amountHt: 400,
        invoiceNumber: "2",
        needsAffectationCheck: true,
      },
    );
    assert.equal(out.totalsTtc.deductibleExpenses, 0);
    assert.equal(out.flaggedForUserConfirmation.length, 2);
  });

  it("holds back an item whose class depends on the unknown VAT", () => {
    const item550 = {
      kind: "renewal_equipment",
      amountTtc: 550,
      amountHt: undefined,
    };
    assert.equal(classify(item550).flaggedForUserConfirmation.length, 1);
    assert.equal(
      classify({ ...item550, vatRate: 0.2 }).totalsTtc.deductibleExpenses,
      550,
    );
    assert.equal(
      classify({ ...item550, vatRate: 0 }).totalsTtc.capitalizedAssets,
      550,
    );
  });

  it("capitalizes improvement works whatever their price", () => {
    const out = classify({ kind: "works", amountTtc: 300, amountHt: 250 });
    assert.equal(out.totalsTtc.capitalizedAssets, 300);
  });
});

describe("answers without every input", () => {
  it("gives the deduction from which réel wins when the price is unknown", () => {
    const { breakEven, microBic, status } = ok(
      "simulate_lmnp.mjs",
      json({
        mode: "qualification",
        taxYear: 2025,
        rentalCategory: "long_term",
        purchaseDate: "2019-01-01",
        rentalStartDate: "2019-01-01",
        annualReceipts: 12000,
        householdFurnishedReceipts: 12000,
        receiptsNMinus1: 12000,
        receiptsNMinus2: 12000,
        deductibleExpenses: 4000,
        tmi: 0.3,
      }),
    );
    assert.equal(status, "LMNP");
    assert.equal(microBic.reelMandatory, false);
    assert.equal(breakEven.deductionNeededForReel, 2000);
    assert.equal(breakEven.microTotalTax, 2916);
    assert.equal(breakEven.reelTotalTaxWithoutDepreciation, 3888);
  });
  it("counts the accountant in the break-even, as the comparison does", () => {
    const out = sim({ accountingFees: 500 });
    const { deductionNeededForReel } = out.breakEven;
    const rate = 0.3 + 0.186 - 0.068 * 0.3;
    assert.ok(
      Math.abs(
        (out.regimeReel.depreciationDeducted - deductionNeededForReel) * rate -
          out.comparison.annualGainReelVsMicro,
      ) < 0.05,
    );
  });
  it("shows when micro-BIC is lost and which receipts decide it", () => {
    const { microBic } = ok(
      "simulate_lmnp.mjs",
      json({
        mode: "qualification",
        taxYear: 2025,
        rentalCategory: "unclassified_tourist",
        purchaseDate: "2022-01-01",
        rentalStartDate: "2022-01-01",
        annualReceipts: 20000,
        householdFurnishedReceipts: 20000,
        receiptsNMinus1: 20000,
        receiptsNMinus2: 18000,
      }),
    );
    assert.equal(microBic.reelMandatory, true);
    assert.deepEqual(microBic.receiptsCompared, { 2023: 18000, 2024: 20000 });
  });
  it("names the omitted figures that favour one regime", () => {
    const names = sim({}).omittedInputs.map((w) => w.split(" ")[0]);
    assert.deepEqual(names, [
      "ownership",
      "accountingFees",
      "acquisitionFees",
      "furnitureValue",
    ]);
    assert.deepEqual(
      sim({
        ownership: "sole",
        accountingFees: 0,
        acquisitionFees: 0,
        furnitureValue: 0,
      }).omittedInputs,
      [],
    );
  });
  it("gives the date limit to change regime", () => {
    assert.match(sim({}).regimeChoice.rule, /return for 2025 income/);
    const old = sim({
      purchaseDate: "2023-01-01",
      rentalStartDate: "2023-01-01",
      receiptsNMinus1: 11400,
      receiptsNMinus2: 11400,
      history: { regimeUsed: "micro" },
    });
    assert.match(old.regimeChoice.rule, /return for 2024 income, in 2025/);
  });
  it("tests other sale prices, which can change the winner", () => {
    const { bySalePrice, netGainReelVsMicro } = sim({
      ...facts2026(),
      accountingFees: 500,
      landShare: 0.2,
      resale: { saleDate: "2034-01-02", estimatedSalePrice: 160000 },
    }).resaleImpact;
    assert.equal(bySalePrice.length, 4);
    assert.ok(netGainReelVsMicro > bySalePrice[1].netGainReelVsMicro);
    assert.ok(new Set(bySalePrice.map((p) => p.result)).size > 1);
  });
  it("shows a voted act with the rules of the open year only", () => {
    const show = (year) =>
      ok("rules.mjs", ["show", "--year", year, "--category", "long_term"]);
    assert.equal(show("2026").pending[0].act, "LF 2027");
    assert.deepEqual(show("2025").pending, []);
    const offline = sim({
      ...facts2026({ legalBasis: undefined }),
      confidenceInputs: { webVerified: false },
    });
    assert.match(offline.legalStatus.pendingInFiles[0], /^LF 2027/);
  });
});

describe("answers without every input: ceiling", () => {
  it("warns when receipts exceed the ceiling while micro-BIC still applies", () => {
    const { microBic } = ok(
      "simulate_lmnp.mjs",
      json({
        mode: "qualification",
        taxYear: 2025,
        rentalCategory: "unclassified_tourist",
        purchaseDate: "2025-01-01",
        rentalStartDate: "2025-01-01",
        annualReceipts: 20000,
        householdFurnishedReceipts: 20000,
      }),
    );
    assert.equal(microBic.eligible, true);
    assert.match(microBic.warning, /15000 EUR/);
    assert.equal(sim({}).microBic.warning, undefined);
  });
});

describe("answers without every input: purchase fees", () => {
  it("does not depreciate the land part of capitalized fees", () => {
    const { regimeReel } = sim({ landShare: 0.2, acquisitionFees: 12000 });
    assert.equal(regimeReel.depreciableBuildingBase, 137600);
  });
});

describe("status and thresholds by year and by receipts", () => {
  const qualify = (over) =>
    sim({
      mode: "qualification",
      purchaseDate: "2020-01-01",
      rentalStartDate: "2020-01-01",
      ...over,
    });

  it("tests LMP every year of a projection", () => {
    const growing = {
      taxYear: 2022,
      purchaseDate: "2010-01-01",
      rentalStartDate: "2022-10-01",
      depreciationPropertyBase: 200000,
      annualReceipts: 7000,
      householdFurnishedReceipts: 7000,
      deductibleExpenses: 1000,
      normalYear: { receipts: 28000, deductibleExpenses: 4000 },
      resale: { saleDate: "2025-06-30", estimatedSalePrice: 300000 },
    };
    const resale = (otherHouseholdEarnedIncome) =>
      sim({ ...growing, otherHouseholdEarnedIncome }).resaleImpact;
    const lmp = resale(0);
    assert.equal(lmp.withheld, true);
    assert.equal(lmp.statusByYear[2022], "LMNP");
    assert.equal(lmp.statusByYear[2023], "LMP");
    // Everything stops with the sale: its receipts are scaled to a full year.
    assert.equal(lmp.statusByYear[2025], "LMP");
    assert.match(resale(undefined).reason, /otherHouseholdEarnedIncome/);
    assert.equal(resale(60000).withheld, undefined);
  });

  it("counts short-term receipts only for URSSAF", () => {
    const mixed = {
      rentalCategory: "classified_tourist",
      annualReceipts: 5000,
      householdFurnishedReceipts: 25000,
      otherHouseholdEarnedIncome: 60000,
    };
    const regime = (over) =>
      qualify({ ...mixed, ...over }).statusChecks.socialRegime;
    assert.equal(
      regime({ householdShortTermReceipts: 5000 }),
      "PRELEVEMENTS_SOCIAUX",
    );
    assert.equal(regime({ householdShortTermReceipts: 24000 }), "URSSAF_SSI");
    assert.equal(regime({}), "UNKNOWN_ASK_SHORT_TERM_RECEIPTS");
    simFails(mixed, /householdShortTermReceipts/);
    const longTerm = qualify({
      ...mixed,
      rentalCategory: "long_term",
      householdFurnishedReceipts: 30000,
      householdShortTermReceipts: 24000,
    }).statusChecks;
    assert.equal(longTerm.socialRegime, "PRELEVEMENTS_SOCIAUX");
    assert.match(longTerm.warnings.join(" "), /other short-term/);
  });

  it("reads the CFE exemption on the reference year", () => {
    const cfe = (over) => qualify(over).cfe.status;
    const low = { annualReceipts: 3000, householdFurnishedReceipts: 3000 };
    assert.equal(cfe({ ...low, receiptsNMinus2: 12000 }), "LIABLE");
    assert.equal(cfe({ receiptsNMinus2: 4000 }), "EXEMPT_LOW_RECEIPTS");
    assert.equal(cfe(low), "UNKNOWN_ASK_REFERENCE_RECEIPTS");
    // Created the year before: that first year is the reference.
    const created = {
      purchaseDate: "2024-01-01",
      rentalStartDate: "2024-01-01",
    };
    assert.equal(cfe({ ...created, receiptsNMinus1: 12000 }), "LIABLE");
    assert.equal(
      cfe({ householdFurnishedReceipts: 20000, receiptsNMinus2: 4000 }),
      "UNKNOWN_ASK_REFERENCE_RECEIPTS",
    );
    assert.equal(
      cfe({
        householdFurnishedReceipts: 20000,
        cfeReferenceReceipts: 20000,
      }),
      "LIABLE",
    );
  });

  it("exempts a new rental in its first year, other rentals or not", () => {
    const { cfe } = qualify({
      purchaseDate: "2025-03-01",
      rentalStartDate: "2025-04-01",
      householdFurnishedReceipts: 21400,
    });
    assert.equal(cfe.status, "EXEMPT_CREATION_YEAR_FILE_1447_C_SD");
    assert.match(cfe.otherRentals, /own CFE/);
  });

  it("projects the micro ceiling with receipts of the same category", () => {
    const project = (over) =>
      sim({
        rentalCategory: "unclassified_tourist",
        purchaseDate: "2020-01-01",
        rentalStartDate: "2020-01-01",
        history: { regimeUsed: "micro" },
        annualReceipts: 8000,
        householdFurnishedReceipts: 20000,
        receiptsNMinus1: 8000,
        receiptsNMinus2: 8000,
        confidenceInputs: { webVerified: false },
        resale: { saleDate: "2028-12-31", estimatedSalePrice: 200000 },
        ...over,
      });
    const last = (out) => out.resaleImpact.years.at(-1).microEligible;
    const separate = project({ otherSameCategoryReceipts: 0 });
    assert.equal(last(separate), true);
    assert.equal(separate.microBic.warning, undefined);
    assert.equal(last(project({ otherSameCategoryReceipts: 12000 })), false);
    const unknown = project({});
    assert.equal(
      unknown.resaleImpact.recommendedRegime,
      "UNRESOLVED_MICRO_ELIGIBILITY",
    );
    assert.match(unknown.microBic.warning, /otherSameCategoryReceipts/);
  });
});

describe("rules of past years", () => {
  const year = (taxYear, over = {}) => ({
    taxYear,
    purchaseDate: `${taxYear}-01-01`,
    rentalStartDate: `${taxYear}-01-01`,
    ...over,
  });

  it("raises the income tax of réel without a management body until 2022", () => {
    const tax = (taxYear, approvedManagementBody) =>
      sim(year(taxYear, { approvedManagementBody })).regimeReel;
    assert.equal(tax(2020, true).incomeTax, 920);
    assert.equal(tax(2020, false).incomeTax, 1104);
    assert.equal(tax(2021, false).incomeTax, 1058);
    assert.equal(tax(2022, false).incomeTax, 1012);
    assert.equal(tax(2023, false).incomeTax, 920);
    assert.equal(
      tax(2020, false).socialContributions,
      tax(2020, true).socialContributions,
    );
    const asked = (taxYear) =>
      sim(year(taxYear)).omittedInputs.some((w) =>
        w.startsWith("approvedManagementBody"),
      );
    assert.equal(asked(2021), true);
    assert.equal(asked(2023), false);
  });

  it("keeps the break-even in line with the comparison before 2023", () => {
    const out = sim(year(2020, { accountingFees: 500 }));
    const rate = 0.3 * 1.2 + 0.172 - 0.068 * 0.3;
    assert.ok(
      Math.abs(
        (out.regimeReel.depreciationDeducted -
          out.breakEven.deductionNeededForReel) *
          rate -
          out.comparison.annualGainReelVsMicro,
      ) < 0.05,
    );
  });

  it("asks for the zone of a classified rental in 2023 and 2024", () => {
    const classified = (over) =>
      year(2024, {
        rentalCategory: "classified_tourist",
        purchaseDate: "2020-01-01",
        rentalStartDate: "2020-01-01",
        history: { regimeUsed: "micro" },
        annualReceipts: 12000,
        householdFurnishedReceipts: 12000,
        receiptsNMinus1: 12000,
        receiptsNMinus2: 12000,
        ...over,
      });
    const base = (over) => sim(classified(over)).microBic.taxableBase;
    assert.equal(base({ classifiedInZoneB2OrC: true }), 960);
    assert.equal(base({ classifiedInZoneB2OrC: false }), 3480);
    assert.equal(base({ receiptsNMinus1: 16000 }), 3480);
    simFails(classified(), /classifiedInZoneB2OrC/);
    const { microBic } = sim(classified({ mode: "qualification" }));
    assert.equal(microBic.allowanceRate, null);
    assert.match(microBic.allowanceQuestion, /classifiedInZoneB2OrC/);
  });
});

describe("purchase fees and owners at the sale", () => {
  it("never depreciates the old fees of a home owned before", () => {
    const owned = {
      purchaseDate: "2017-01-01",
      acquisitionPrice: 150000,
      depreciationPropertyBase: 190000,
      acquisitionFees: 12000,
      landShare: 0.2,
    };
    for (const acquisitionFeesMode of ["capitalize", "expense_year1"]) {
      const out = sim({ ...owned, acquisitionFeesMode });
      assert.equal(out.regimeReel.depreciableBuildingBase, 152000);
      assert.equal(out.regimeReel.acquisitionFeesExpensed, 0);
    }
    const names = (over) =>
      sim({ ...owned, ...over }).omittedInputs.map((w) => w.split(" ")[0]);
    assert.ok(
      !names({ acquisitionFees: undefined }).includes("acquisitionFees"),
    );
  });

  it("counts fees expensed before taxYear only as the flat amount", () => {
    const existing = {
      purchaseDate: "2022-01-01",
      rentalStartDate: "2022-01-01",
      receiptsNMinus1: 11400,
      receiptsNMinus2: 11400,
      acquisitionFees: 20000,
      history: {
        regimeUsed: "reel",
        immovableDepreciationDeducted: { building: 0, works: 0 },
        deferredDepreciation: { building: 0, works: 0, furniture: 0 },
        deficits: [],
      },
      resale: { saleDate: "2025-12-31", estimatedSalePrice: 200000 },
    };
    const fees = (acquisitionFeesMode) =>
      sim({ ...existing, acquisitionFeesMode }).resaleImpact.feesCounted;
    assert.deepEqual(fees("expense_year1"), { micro: 12000, reel: 12000 });
    assert.deepEqual(fees("capitalize"), { micro: 20000, reel: 20000 });
    assert.ok(
      sim(existing).omittedInputs.some((w) =>
        w.startsWith("acquisitionFeesMode"),
      ),
    );
  });

  it("applies the surtax to the share of each owner", () => {
    const sale = (ownerShares) =>
      sim({
        taxYear: 2020,
        purchaseDate: "2020-01-01",
        rentalStartDate: "2020-01-01",
        resale: {
          saleDate: "2025-02-14",
          estimatedSalePrice: 286000,
          ownerShares,
        },
      }).resaleImpact;
    // 286,000 - (160,000 + 12,000 + 24,000) = 90,000, the BOFiP example.
    assert.equal(sale([0.5, 0.5]).surtax.micro, 0);
    assert.equal(sale([1]).surtax.micro, 1800);
    assert.match(sale(undefined).surtaxWarning, /ownerShares/);
    assert.equal(sale([1]).surtaxWarning, undefined);
    simFails(
      {
        resale: {
          saleDate: "2025-12-31",
          estimatedSalePrice: 200000,
          ownerShares: [0.5, 0.4],
        },
      },
      /ownerShares/,
    );
  });
});

describe("pending cap shared by several rentals", () => {
  it("limits each category, then the total of both", () => {
    const cap = (rentalCategory, dwellingCapUsedElsewhere) =>
      sim(
        facts2026({
          rentalCategory,
          legalBasis: undefined,
          confidenceInputs: { webVerified: false },
          acquisitionPrice: 900000,
          dwellingCapUsedElsewhere,
          resale: FUTURE_SALE,
        }),
      ).resaleImpact.ifPendingLawPasses.years[1].depreciation.building;
    assert.equal(cap("classified_tourist"), 5000);
    assert.equal(cap("classified_tourist", { standard: 6000 }), 4000);
    assert.equal(cap("classified_tourist", { tourist: 2000 }), 3000);
    assert.equal(cap("long_term", { tourist: 3000 }), 7000);
    simFails({ dwellingCapUsedElsewhere: 6000 }, /dwellingCapUsedElsewhere/);
  });
});

describe("first furnishing spread over several periods", () => {
  it("counts the items set apart in the total", () => {
    const item300 = {
      kind: "initial_furnishing",
      amountTtc: 360,
      amountHt: 300,
    };
    for (const date of ["2024-12-20", "2026-01-05"]) {
      const out = classify(
        { ...item300, invoiceNumber: "1", date },
        {
          ...item300,
          invoiceNumber: "2",
        },
      );
      assert.equal(out.totalsTtc.capitalizedAssets, 360);
      assert.equal(out.totalsTtc.deductibleExpenses, 0);
    }
    const [before] = classify({
      ...item300,
      date: "2024-12-20",
    }).excludedPriorToStart;
    assert.match(before.note, /depreciable/);
  });

  it("flags a renewal that another year could tip over", () => {
    const renewal = { kind: "full_renewal", amountTtc: 360, amountHt: 300 };
    const out = classify(
      { ...renewal, invoiceNumber: "1", date: "2026-01-05" },
      { ...renewal, invoiceNumber: "2" },
    );
    assert.equal(out.flaggedForUserConfirmation.length, 1);
  });
});

describe("form boxes", () => {
  const forms = (year) => ok("rules.mjs", ["forms", "--year", String(year)]);

  it("change meaning from one year to the next", () => {
    const line = (year, key) => forms(year).personalReturn.lines[key][0];
    assert.equal(line(2024, "lmnp.micro.other"), "5ND");
    assert.equal(line(2025, "lmnp.micro.other"), "5NI");
    assert.equal(line(2025, "lmnp.microSocial.unclassified"), "5NK");
    assert.equal(
      forms(2021).personalReturn.linesWithoutApprovedBody[
        "lmnp.reel.profit"
      ][0],
      "5NK",
    );
    assert.equal(
      forms(2023).personalReturn.linesWithoutApprovedBody,
      undefined,
    );
    assert.equal(forms(2025).personalReturn.priorLmnpDeficits["5GI"], 2023);
    const { formChanges } = ok("rules.mjs", [
      "compare",
      "--from",
      "2024",
      "--to",
      "2025",
    ]);
    assert.ok(formChanges["lmnp.micro.other"]);
  });

  it("are refused when wrong, unsourced or from another year", () => {
    const check = (name, edit, pattern) =>
      fails(
        "rules.mjs",
        ["check", ...editedRules(name, "forms/2025.json", edit)],
        pattern,
      );
    check(
      "box",
      (d) => (d.personalReturn.lines["lmnp.reel.profit"] = ["5NA", "5OA"]),
      /invalid box/,
    );
    check("source", (d) => (d.personalReturn.source = "x"), /unknown source/);
    check(
      "shift",
      (d) => (d.personalReturn.priorLmnpDeficits["5GJ"] = 2023),
      /ten years/,
    );
    check(
      "archive",
      (d) =>
        (d.sources.cpro.archivedCopy =
          "https://web.archive.org/web/20260101000000/https://example.com/a.pdf"),
      /archivedCopy/,
    );
    fails("rules.mjs", ["forms", "--year", "2019"], /No forms file/);
  });
});

describe("ownership", () => {
  it("excludes an indivision from micro-BIC, and warns for spouses", () => {
    const out = sim({ ownership: "indivision" });
    assert.equal(out.microBic.eligible, false);
    assert.equal(out.comparison.recommendedRegime, "REGIME_REEL_MANDATORY");
    assert.match(out.microBic.source, /BOI-BIC-DECLA-10-10-20/);
    assert.match(out.regimeChoice.rule, /no option/);
    const spouses = sim({ ownership: "spouses_indivision" });
    assert.equal(spouses.microBic.eligible, null);
    assert.equal(
      spouses.comparison.recommendedRegime,
      "UNRESOLVED_MICRO_ELIGIBILITY",
    );
    assert.match(spouses.microBic.ownershipWarning, /SIE/);
    assert.ok(sim({}).omittedInputs.some((w) => /ownership/.test(w)));
    assert.equal(
      sim({ ownership: "sole" }).omittedInputs.some((w) => /ownership/.test(w)),
      false,
    );
  });
});

describe("declaration", () => {
  const reel = (over = {}) => ({
    propertyCharges: 2000,
    taxes: 1000,
    interest: 1500,
    activityCharges: 0,
    depreciation: 5000,
    deferredDepreciation: 0,
    ...over,
  });
  const activity = (over = {}) => ({
    regime: "reel",
    ownership: "sole",
    split: [{ declarant: "1", share: 1 }],
    receipts: [{ category: "long_term", amount: 12000 }],
    ...(over.regime === "micro" ? {} : { reel: reel() }),
    ...over,
  });
  const input = (activities, over = {}) => ({
    taxYear: 2025,
    status: "LMNP",
    activities: [activities].flat(),
    priorLmnpDeficits: [],
    ...over,
  });
  const prepare = (...args) =>
    ok("prepare_declaration.mjs", json(input(...args)));
  const refuses = (pattern, ...args) =>
    fails("prepare_declaration.mjs", json(input(...args)), pattern);
  const boxes = (out) =>
    Object.fromEntries(out.personalReturn.map((b) => [b.box, b.amount]));
  const lines = (out) =>
    Object.fromEntries(
      out.activities[0].businessReturn.map((l) => [l.line, l.amount]),
    );
  const social = (out) =>
    Object.fromEntries(out.socialSection.map((l) => [l.box, l.amount]));

  it("gives the profit before past deficits, which have their own boxes", () => {
    const out = prepare(
      activity({ reel: reel({ deferredDepreciation: 4000 }) }),
      { priorLmnpDeficits: [{ year: 2023, amount: 1000 }] },
    );
    assert.deepEqual(boxes(out), { "5NA": 1000, "5GI": 1000 });
    const l = lines(out);
    assert.deepEqual(
      [l[218], l[242], l[244], l[254], l[294], l[312], l[350], l[370]],
      [12000, 2000, 1000, 5000, 1500, 2500, 1500, 1000],
    );
    assert.equal(l[360], undefined);
    assert.equal(out.activities[0].deferredDepreciation.end, 2500);
    assert.equal(out.household.taxableAfterPastDeficits, 0);
    assert.ok(out.attachments.some((a) => /BOI-FORM-000038/.test(a)));
    assert.ok(out.warnings.some((w) => /This is a choice/.test(w)));
    assert.ok(
      out.warnings.some((w) => /season for 2025 income is over/.test(w)),
    );
  });

  it("never makes a deficit with depreciation, but does with charges", () => {
    const capped = prepare(activity({ reel: reel({ depreciation: 9000 }) }));
    assert.equal(boxes(capped)["5NA"], 0);
    assert.equal(lines(capped)[314], 1500);
    assert.equal(lines(capped)[318], 1500);
    assert.equal(capped.activities[0].deferredDepreciation.end, 1500);
    // The accountant is not a charge of the property (art. 39 C limit).
    const loss = prepare(
      activity({ reel: reel({ depreciation: 9000, activityCharges: 600 }) }),
    );
    assert.equal(boxes(loss)["5NY"], 600);
    assert.deepEqual(loss.household.deficitsCarriedToNextYear, [
      { year: 2025, amount: 600 },
    ]);
  });

  it("agrees with the simulator on the réel result", () => {
    const year = sim({ accountingFees: 0 }).regimeReel;
    const out = prepare(
      activity({
        receipts: [{ category: "long_term", amount: 11400 }],
        reel: reel({
          propertyCharges: 3800,
          taxes: 0,
          interest: 0,
          depreciation:
            year.depreciationDeducted + year.depreciationCarriedForward,
        }),
      }),
    );
    assert.equal(boxes(out)["5NA"], Math.round(year.taxableBase));
    assert.ok(
      Math.abs(
        out.activities[0].deferredDepreciation.end -
          year.depreciationCarriedForward,
      ) < 0.02,
    );
  });

  it("gives gross receipts per category and declarant under micro-BIC", () => {
    const micro = (over) => activity({ regime: "micro", ...over });
    const out = prepare([
      micro({
        receipts: [
          { category: "long_term", amount: 9000 },
          { category: "managed_residence", amount: 1000 },
          { category: "unclassified_tourist", amount: 4000 },
        ],
        socialContributions: false,
      }),
      micro({
        split: [{ declarant: "2", share: 1 }],
        receipts: [{ category: "classified_tourist", amount: 30000 }],
        socialContributions: true,
      }),
    ]);
    assert.deepEqual(boxes(out), { "5NI": 10000, "5NH": 4000, "5OJ": 30000 });
    assert.deepEqual(social(out), { DSYB: true });
    assert.equal(out.household.resultBeforePastDeficits, 22800);
    const old = prepare(
      micro({ receipts: [{ category: "long_term", amount: 9000 }] }),
      {
        taxYear: 2024,
      },
    );
    assert.deepEqual(boxes(old), { "5ND": 9000 });
  });

  it("keeps the largest number of months, and does not add them up", () => {
    const part = activity({ regime: "micro", exerciseMonths: 7 });
    assert.equal(boxes(prepare([part, part]))["5CD"], 7);
  });

  it("uses the box of the special allowance only where the form has it", () => {
    const zone = activity({
      regime: "micro",
      socialContributions: false,
      receipts: [
        { category: "classified_tourist", amount: 10000, zoneAllowance: true },
      ],
    });
    assert.deepEqual(boxes(prepare(zone, { taxYear: 2023 })), { "5QS": 10000 });
    const out = prepare(zone, { taxYear: 2024 });
    assert.deepEqual(boxes(out), { "5NG": 10000 });
    assert.ok(out.warnings.some((w) => /no box/.test(w)));
    refuses(/zoneAllowance/, zone);
  });

  it("splits by approved body up to 2022", () => {
    const year = { taxYear: 2021 };
    refuses(/approvedManagementBody/, activity(), year);
    const without = activity({ reel: reel({ approvedManagementBody: false }) });
    const out = prepare(without, year);
    assert.deepEqual(boxes(out), { "5NK": 2500 });
    assert.equal(out.activities[0].businessReturn[0].line, null);
  });

  it("sends the gross social income apart from the tax result", () => {
    const out = prepare(
      activity({
        receipts: [{ category: "unclassified_tourist", amount: 30000 }],
        socialContributions: true,
        reel: reel({ ownerSocialContributions: 4000 }),
      }),
    );
    assert.deepEqual(boxes(out), { "5NM": 16500 });
    assert.deepEqual(social(out), { DSYA: true, DSDE: 20500 });
    assert.equal(lines(out)[252], 4000);
    assert.equal(lines(out)[693], 20500);
  });

  const sale = (over = {}) => ({
    saleDate: "2025-06-30",
    acquisitionDate: "2015-01-15",
    netSalePrice: 200000,
    landSalePrice: 40000,
    landCost: 30000,
    buildingCost: 120000,
    depreciationDeducted: 50000,
    professionalYears: 7,
    averageReceiptsBeforeVat: 108000,
    ...over,
  });
  const lmp = (over) =>
    prepare(
      activity({
        receipts: [{ category: "long_term", amount: 60000 }],
        reel: reel({
          propertyCharges: 20000,
          taxes: 0,
          interest: 0,
          depreciation: 30000,
        }),
        sale: sale(over),
      }),
      { status: "LMP" },
    );

  it("splits and exempts a professional gain", () => {
    const out = lmp();
    const { gain, shortTerm, longTerm, exemptShare } =
      out.activities[0].professionalGain;
    assert.deepEqual(
      [gain, shortTerm, longTerm, exemptShare],
      [100000, 50000, 50000, 0.5],
    );
    assert.deepEqual(boxes(out), { "5KC": 35000, "5DK": 25000, "5KE": 25000 });
    // The exempt short-term gain stays in the social base.
    assert.deepEqual(social(out), { DSDE: 60000 });
    const early = lmp({ professionalYears: 4 });
    assert.equal(boxes(early)["5KE"], 50000);
    const full = lmp({ averageReceiptsBeforeVat: 80000 });
    assert.deepEqual(boxes(full), { "5KC": 10000 });
    const recent = lmp({ acquisitionDate: "2024-01-15", professionalYears: 1 });
    assert.deepEqual(boxes(recent), { "5KC": 110000, "5DK": 100000 });
  });

  it("keeps a loss on the building short term", () => {
    const { professionalGain } = lmp({
      netSalePrice: 90000,
      landSalePrice: 30000,
    }).activities[0];
    assert.deepEqual(
      [professionalGain.shortTerm, professionalGain.longTerm],
      [-10000, 0],
    );
  });

  it("does not use LMNP deficits as LMP, and flags the micro box", () => {
    const out = prepare(
      activity({
        regime: "micro",
        receipts: [{ category: "unclassified_tourist", amount: 30000 }],
      }),
      { status: "LMP", priorLmnpDeficits: [{ year: 2020, amount: 500 }] },
    );
    assert.deepEqual(boxes(out), { "5KP": 30000 });
    assert.ok(out.warnings.some((w) => /30 %/.test(w)));
    assert.ok(out.warnings.some((w) => /LMNP deficits cannot/.test(w)));
  });

  it("gives no box for a year whose forms are not out", () => {
    const out = prepare(activity(), { taxYear: 2026 });
    assert.equal(out.draft, true);
    assert.deepEqual(
      out.personalReturn.map((b) => [b.box, b.amount]),
      [[null, 2500]],
    );
    assert.match(out.personalReturn[0].label, /non professionnelles.*réel/);
    assert.equal(out.businessReturnDeadline.date, "2027-05-04");
    assert.ok(out.warnings.some((w) => /Never reuse/.test(w)));
  });

  it("refuses what would give a wrong return", () => {
    const micro = { regime: "micro" };
    refuses(/indivision/, activity({ ...micro, ownership: "indivision" }));
    refuses(
      /socialContributions/,
      activity({
        ...micro,
        receipts: [{ category: "classified_tourist", amount: 1 }],
      }),
    );
    refuses(/privateGain/, activity({ sale: sale() }));
    refuses(
      /deferredDepreciationUsed/,
      activity({
        reel: reel({
          deferredDepreciation: 100,
          deferredDepreciationUsed: 200,
        }),
      }),
    );
    refuses(/priorLmnpDeficits/, activity(), { priorLmnpDeficits: undefined });
    refuses(/share/, activity({ split: [{ declarant: "1", share: 0.5 }] }));
  });

  it("lists lost deficits and the reference-income box of an LMNP sale", () => {
    const out = prepare(activity(), {
      priorLmnpDeficits: [
        { year: 2014, amount: 700 },
        { year: 2015, amount: 300 },
      ],
      privateGain: 12000,
    });
    assert.deepEqual(boxes(out), { "5NA": 2500, "5GA": 300, "3VZ": 12000 });
    assert.ok(out.warnings.some((w) => /2014 \(700 EUR\)/.test(w)));
  });
});
