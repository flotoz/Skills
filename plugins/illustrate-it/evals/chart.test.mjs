import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, describe, it } from "node:test";
import { lint } from "../skills/illustrate-it/scripts/check-illustration.mjs";
import { importTool } from "../skills/illustrate-it/scripts/mise-tool.mjs";

const CHART = join(
  dirname(fileURLToPath(import.meta.url)),
  "../skills/illustrate-it/scripts/chart.mjs",
);
const directory = mkdtempSync(join(tmpdir(), "chart-"));
after(() => rmSync(directory, { recursive: true, force: true }));

const render = (spec, ...flags) => {
  const path = join(directory, "chart.json");
  writeFileSync(path, JSON.stringify(spec));
  const run = spawnSync(process.execPath, [CHART, path, ...flags], {
    encoding: "utf8",
  });
  return { ...run, svgPath: path.replace(/\.json$/, ".svg") };
};

const factors = ["Surface", "Rooms", "Age", "Value"];
const correlation = {
  type: "heatmap",
  title: "Correlation of rating factors",
  description:
    "Surface and insured value move together; building age barely relates to the others.",
  rows: factors,
  center: 0,
  values: [
    [1, 0.71, -0.12, 0.82],
    [0.71, 1, -0.05, 0.64],
    [-0.12, -0.05, 1, -0.31],
    [0.82, 0.64, -0.31, 1],
  ],
};

describe("heatmap", () => {
  it("renders a diverging matrix that passes the illustration lint", () => {
    const { status, stderr, svgPath } = render(correlation);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.match(svg, /class="heat-high-4"/);
    assert.match(svg, /class="heat-low-1"/);
    assert.match(svg, />0\.82</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("uses one hue for a sequential matrix", () => {
    const { status, stderr, svgPath } = render({
      ...correlation,
      center: undefined,
      values: correlation.values.map((row) => row.map(Math.abs)),
    });
    assert.equal(status, 0, stderr);
    assert.doesNotMatch(readFileSync(svgPath, "utf8"), /class="heat-low-/);
  });

  it("refuses more than 12 rows", () => {
    const rows = Array.from({ length: 13 }, (_, index) => `R${index}`);
    const { status, stderr } = render({
      ...correlation,
      rows,
      values: rows.map(() => rows.map(() => 0.5)),
    });
    assert.equal(status, 1);
    assert.match(stderr, /at most 12/);
  });

  it("refuses a row of the wrong length", () => {
    const { status, stderr } = render({
      ...correlation,
      values: [...correlation.values.slice(0, 3), [1, 2]],
    });
    assert.equal(status, 1);
    assert.match(stderr, /one value per column/);
  });

  it("refuses a column label wider than its cell", () => {
    const rows = Array.from(
      { length: 12 },
      (_, index) => `A rather long factor name ${index}`,
    );
    const { status, stderr } = render({
      ...correlation,
      rows,
      values: rows.map(() => rows.map(() => 0.5)),
    });
    assert.equal(status, 1);
    assert.match(stderr, /shorten/);
  });

  it("refuses an empty matrix", () => {
    const { status, stderr } = render({ ...correlation, rows: [], values: [] });
    assert.equal(status, 1);
    assert.match(stderr, /at least one row and one column/);
  });

  it("refuses a center that is not a number", () => {
    const { status, stderr } = render({ ...correlation, center: "0" });
    assert.equal(status, 1);
    assert.match(stderr, /center, min and max must be numbers/);
  });

  it("names the row labels when they leave no room for the cells", () => {
    const rows = ["A".repeat(100), "B"];
    const { status, stderr } = render({
      ...correlation,
      rows,
      values: [
        [1, 0.5],
        [0.5, 1],
      ],
    });
    assert.equal(status, 1);
    assert.match(stderr, /row labels/);
  });

  it("stretches a diverging scale to min", () => {
    const { status, stderr, svgPath } = render({
      ...correlation,
      min: -2,
      values: [
        [1, 0.4, -0.1, 0.4],
        [0.4, 1, 0, 0.3],
        [-0.1, 0, 1, -0.2],
        [0.4, 0.3, -0.2, 1],
      ],
    });
    assert.equal(status, 0, stderr);
    assert.match(readFileSync(svgPath, "utf8"), />-2\.0</);
  });

  it("keeps the legend labels apart for wide values", () => {
    const { status, stderr, svgPath } = render({
      ...correlation,
      center: undefined,
      unit: "€",
      rows: ["A", "B"],
      values: [
        [12000, 50000],
        [30000, 99999],
      ],
    });
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    const [low, high] = [
      ...svg.matchAll(
        /<text class="muted(?: end)?" x="([\d.]+)" y="\d+">([^<]*€)</g,
      ),
    ].map(([, x, label]) => ({ x: Number(x), width: label.length * 7.2 }));
    assert.ok(high.x - high.width > low.x + low.width);
  });

  it("prints the matrix as a Markdown table", () => {
    const { status, stdout } = render(correlation, "--table");
    assert.equal(status, 0);
    assert.match(stdout, /\| {2}\| Surface \| Rooms \| Age \| Value \|/);
    assert.match(stdout, /\| Value \| 0\.82 \| 0\.64 \| -0\.31 \| 1\.00 \|/);
  });
});

const models = {
  type: "radar",
  title: "Candidate models on five criteria",
  description:
    "Model A wins on accuracy and context, Model C on latency, cost and residency; Model B has no weak spot.",
  categories: ["Accuracy", "Latency", "Cost", "Context", "Residency"],
  max: 5,
  series: [
    { name: "Model A", values: [5, 2, 2, 5, 3] },
    { name: "Model B", values: [4, 4, 3, 4, 5] },
    { name: "Model C", values: [3, 5, 5, 2, 5] },
  ],
};

describe("radar", () => {
  it("renders up to three dashed outlines with every value written, and passes the lint", () => {
    const { status, stderr, svgPath } = render(models);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/<path class="line series-\d"/g).length, 3);
    assert.match(svg, /stroke-dasharray="6 4"/);
    assert.match(svg, />5 · 4 · 3</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses fewer than 3 or more than 8 axes", () => {
    for (const count of [2, 9]) {
      const categories = Array.from(
        { length: count },
        (_, index) => `C${index}`,
      );
      const { status, stderr } = render({
        ...models,
        categories,
        series: [{ name: "A", values: categories.map(() => 1) }],
      });
      assert.equal(status, 1);
      assert.match(stderr, /3 to 8 axes/);
    }
  });

  it("refuses a value above max", () => {
    const { status, stderr } = render({ ...models, max: 4 });
    assert.equal(status, 1);
    assert.match(stderr, /above max/);
  });
});

const market = {
  type: "donut",
  title: "Smartphone market share by brand",
  description: "Brand A and Brand B sell half of all smartphones between them.",
  unit: "%",
  categories: ["Brand A", "Brand B", "Others", "Brand C", "Brand D"],
  series: [{ name: "Share", values: [28, 24, 25, 13, 10] }],
  focus: ["Brand A"],
};

describe("donut", () => {
  it("labels every slice with its name and share, and passes the lint", () => {
    const { status, stderr, svgPath } = render(market);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/<path class="(slice|bar-focus)"/g).length, 5);
    assert.match(svg, /Brand A <tspan class="value">28%</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("writes the value and the share when the unit is not a percentage", () => {
    const { status, svgPath } = render({
      ...market,
      unit: "k",
      series: [{ name: "Units", values: [280, 240, 250, 130, 100] }],
    });
    assert.equal(status, 0);
    assert.match(readFileSync(svgPath, "utf8"), /280 k · 28%/);
  });

  it("refuses more than 8 slices", () => {
    const categories = Array.from({ length: 9 }, (_, index) => `S${index}`);
    const { status, stderr } = render({
      ...market,
      categories,
      series: [{ name: "Share", values: categories.map(() => 11) }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /at most 8 slices/);
  });

  it("refuses a slice under 3% of the total", () => {
    const { status, stderr } = render({
      ...market,
      series: [{ name: "Share", values: [28, 24, 25, 21, 2] }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /under 3%/);
  });
});

const satisfaction = {
  type: "gauge",
  title: "Customer satisfaction",
  description: "71% of customers are satisfied, 4 points under the 75% target.",
  unit: "%",
  value: 71,
  max: 100,
  target: 75,
  bands: [
    { to: 50, label: "Poor" },
    { to: 75, label: "Fair" },
    { to: 100, label: "Good" },
  ],
};

describe("gauge", () => {
  it("writes the value, the target and every band name, and passes the lint", () => {
    const { status, stderr, svgPath } = render(satisfaction);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.match(svg, /class="big[^"]*"[^>]*>71%</);
    assert.match(svg, />Target 75%</);
    for (const band of ["Poor", "Fair", "Good"])
      assert.match(svg, new RegExp(`>${band}<`));
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a value outside min and max", () => {
    const { status, stderr } = render({ ...satisfaction, value: 120 });
    assert.equal(status, 1);
    assert.match(stderr, /between min and max/);
  });

  it("refuses bands that do not climb to max", () => {
    const { status, stderr } = render({
      ...satisfaction,
      bands: [
        { to: 75, label: "Fair" },
        { to: 50, label: "Poor" },
      ],
    });
    assert.equal(status, 1);
    assert.match(stderr, /bands must climb/);
  });

  it("prints the measure as a Markdown table", () => {
    const { status, stdout } = render(satisfaction, "--table");
    assert.equal(status, 0);
    assert.match(stdout, /\| Customer satisfaction \| 71% \| 75% \|/);
  });
});

const portfolio = {
  type: "sunburst",
  title: "Quotes by partner, then by product",
  description:
    "Partner A brings 60% of quotes, most of them for home insurance.",
  focus: ["Partner A"],
  children: [
    {
      name: "Partner A",
      children: [
        { name: "Home", value: 1200 },
        { name: "Device", value: 600 },
      ],
    },
    {
      name: "Partner B",
      children: [
        { name: "Travel", value: 500 },
        { name: "Home", value: 300 },
      ],
    },
    { name: "Partner C", children: [{ name: "Device", value: 400 }] },
  ],
};

describe("sunburst", () => {
  it("names every inner and outer slice with its share, and passes the lint", () => {
    const { status, stderr, svgPath } = render(portfolio);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.match(svg, />Partner A</);
    assert.match(svg, /Home <tspan class="value">40%</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a third level", () => {
    const deep = {
      ...portfolio,
      children: [
        {
          name: "A",
          children: [{ name: "B", children: [{ name: "C", value: 1 }] }],
        },
      ],
    };
    const { status, stderr } = render(deep);
    assert.equal(status, 1);
    assert.match(stderr, /two levels/);
  });

  it("refuses an outer slice under 3% of the total", () => {
    const tiny = {
      ...portfolio,
      children: [
        ...portfolio.children,
        { name: "Partner D", children: [{ name: "Pet", value: 20 }] },
      ],
    };
    const { status, stderr } = render(tiny);
    assert.equal(status, 1);
    assert.match(stderr, /under 3%/);
  });
});

const ge = {
  type: "ninebox",
  title: "Where to invest across product lines",
  description:
    "Home, Device and Travel deserve investment; Bike, Legal and Wedding are harvested.",
  xTitle: "Business strength",
  yTitle: "Market attractiveness",
  xLevels: ["High", "Medium", "Low"],
  yLevels: ["High", "Medium", "Low"],
  verdicts: [
    ["Invest", "Invest", "Selective"],
    ["Invest", "Selective", "Harvest"],
    ["Selective", "Harvest", "Harvest"],
  ],
  tones: { Invest: "good", Selective: "neutral", Harvest: "bad" },
  items: [
    { name: "Home", x: "High", y: "High" },
    { name: "Device", x: "Medium", y: "High" },
    { name: "Bike", x: "Medium", y: "Low" },
  ],
};

describe("ninebox", () => {
  it("writes the verdict and the items in every cell, and passes the lint", () => {
    const { status, stderr, svgPath } = render(ge);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/class="verdict[^"]*"/g).length, 9);
    assert.match(svg, />Home</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses an item outside the levels", () => {
    const { status, stderr } = render({
      ...ge,
      items: [{ name: "Pet", x: "Huge", y: "High" }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /Pet: x and y must be one of the levels/);
  });

  it("refuses verdicts that are not 3 × 3", () => {
    const { status, stderr } = render({
      ...ge,
      verdicts: ge.verdicts.slice(0, 2),
    });
    assert.equal(status, 1);
    assert.match(stderr, /3 × 3/);
  });
});

const stacey = {
  type: "stacey",
  title: "Where our projects sit on the Stacey matrix",
  description:
    "The tariff refresh is simple; the AI quote triage is complex; the regulatory overhaul borders on chaos.",
  items: [
    { name: "Tariff refresh", certainty: 0.1, agreement: 0.15 },
    { name: "Cloud migration", certainty: 0.6, agreement: 0.15 },
    { name: "AI quote triage", certainty: 0.55, agreement: 0.6 },
    { name: "Regulatory overhaul", certainty: 0.9, agreement: 0.85 },
  ],
};

describe("stacey", () => {
  it("names the four zones and every project, and passes the lint", () => {
    const { status, stderr, svgPath } = render(stacey);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    for (const zone of ["Simple", "Complicated", "Complex", "Chaos"])
      assert.match(svg, new RegExp(`>${zone}<`));
    assert.match(svg, />AI quote triage</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a position outside 0 to 1", () => {
    const { status, stderr } = render({
      ...stacey,
      items: [{ name: "X", certainty: 1.2, agreement: 0.5 }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /X: certainty and agreement run from 0 to 1/);
  });
});

const bridge = {
  type: "waterfall",
  title: "Gross written premium, 2025 to 2026",
  description:
    "New partners add 120 k€ and price updates 45 k€; churn takes 80 k€.",
  unit: "k€",
  start: { label: "2025", value: 1000 },
  steps: [
    { label: "New partners", value: 120 },
    { label: "Price update", value: 45 },
    { label: "Churn", value: -80 },
  ],
  end: "2026",
};

describe("waterfall", () => {
  it("signs every step, closes on the running total, and passes the lint", () => {
    const { status, stderr, svgPath } = render(bridge);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/class="rise"/g).length, 2);
    assert.equal(svg.match(/class="fall"/g).length, 1);
    assert.match(svg, />\+120 k€</);
    assert.match(svg, />−80 k€</);
    assert.match(svg, />1,085 k€</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("starts the axis above 0 when the steps are small against the totals, and says so", () => {
    const { svgPath } = render(bridge);
    const svg = readFileSync(svgPath, "utf8");
    assert.match(svg, /Axis starts at [\d,]+ k€, totals cut/);
    const tops = [
      ...svg.matchAll(
        /<rect class="(?:slice|rise|fall)" x="[\d.]+" y="([\d.]+)"/g,
      ),
    ].map((m) => m[1]);
    const lastLink = [
      ...svg.matchAll(/<line class="grid" [^>]*y2="([\d.]+)"/g),
    ].at(-1)[1];
    assert.equal(tops.at(-1), lastLink);
  });

  it("refuses a step of zero", () => {
    const { status, stderr } = render({
      ...bridge,
      steps: [{ label: "Nothing", value: 0 }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /Nothing: a step needs a value other than 0/);
  });

  it("refuses more than 12 steps", () => {
    const steps = Array.from({ length: 13 }, (_, i) => ({
      label: `S${i}`,
      value: 1,
    }));
    const { status, stderr } = render({ ...bridge, steps });
    assert.equal(status, 1);
    assert.match(stderr, /at most 12 steps/);
  });
});

const quoteFunnel = {
  type: "funnel",
  title: "From quote request to policy",
  description:
    "Half of the requests become quotes; one in five quotes becomes a policy.",
  categories: ["Requests", "Quotes", "Policies"],
  series: [{ name: "October", values: [4000, 2000, 400] }],
  focus: ["Policies"],
};

describe("funnel", () => {
  it("writes each stage with its share of the first and of the previous, and passes the lint", () => {
    const { status, stderr, svgPath } = render(quoteFunnel);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.match(svg, />2,000 · 50%</);
    assert.match(svg, />20% of Quotes</);
    assert.equal(
      new Set(
        [...svg.matchAll(/<rect class="bar(?:-focus)?" x="([\d.]+)"/g)].map(
          (m) => m[1],
        ),
      ).size,
      1,
    );
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a stage that grows", () => {
    const { status, stderr } = render({
      ...quoteFunnel,
      series: [{ name: "October", values: [4000, 5000, 400] }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /Quotes: a stage cannot grow/);
  });
});

const slaBullets = {
  type: "bullet",
  title: "Partner SLAs against their targets",
  description:
    "Partner A and Partner C miss their availability target; Partner B beats it.",
  unit: "%",
  max: 100,
  bands: [
    { to: 90, label: "Poor" },
    { to: 98, label: "Fair" },
    { to: 100, label: "Good" },
  ],
  rows: [
    { label: "Partner A", value: 97.1, target: 99.5 },
    { label: "Partner B", value: 99.8, target: 99.5 },
    { label: "Partner C", value: 92.4, target: 99 },
  ],
};

describe("bullet", () => {
  it("draws one value bar per row with its target written, and passes the lint", () => {
    const { status, stderr, svgPath } = render(slaBullets);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/class="bar-focus"/g).length, 3);
    assert.match(svg, />97.1% · target 99.5%</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a value above max", () => {
    const { status, stderr } = render({
      ...slaBullets,
      rows: [{ label: "X", value: 120, target: 99 }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /X: value and target must sit between 0 and max/);
  });
});

const shareShift = {
  type: "slope",
  title: "Share of quotes by partner, Q3 to Q4",
  description:
    "Partner A gains 6 points while every other partner loses share.",
  unit: "%",
  categories: ["Q3", "Q4"],
  focus: ["Partner A"],
  series: [
    { name: "Partner A", values: [28, 34] },
    { name: "Partner B", values: [30, 27] },
    { name: "Partner C", values: [22, 21] },
  ],
};

describe("slope", () => {
  it("names every line at both ends, colours only the focus, and passes the lint", () => {
    const { status, stderr, svgPath } = render(shareShift);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/class="line series-0"/g).length, 1);
    assert.equal(svg.match(/class="line slope-other"/g).length, 2);
    assert.match(svg, /Partner A <tspan class="value">28%</);
    assert.match(svg, /<tspan class="value">34%<\/tspan> Partner A/);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses more than two points", () => {
    const { status, stderr } = render({
      ...shareShift,
      categories: ["Q2", "Q3", "Q4"],
    });
    assert.equal(status, 1);
    assert.match(stderr, /two points/);
  });
});

const tiles = {
  type: "kpi",
  title: "Quote API, October",
  description: "Volume and conversion rise; latency rises too, which is worse.",
  tiles: [
    {
      label: "Quotes",
      value: 182000,
      delta: 12,
      deltaUnit: "%",
      period: "September",
    },
    {
      label: "Conversion",
      value: 21.4,
      unit: "%",
      delta: 1.2,
      deltaUnit: "pts",
      period: "September",
    },
    {
      label: "p95 latency",
      value: 420,
      unit: "ms",
      delta: 35,
      deltaUnit: "ms",
      period: "September",
      better: "down",
    },
  ],
};

describe("kpi", () => {
  it("writes each value and its signed change, marks bad changes, and passes the lint", () => {
    const { status, stderr, svgPath } = render(tiles);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/class="big[^"]*"/g).length, 3);
    assert.match(svg, />\+1.2 pts vs September</);
    assert.equal(svg.match(/>worse</g).length, 1);
    assert.equal(svg.match(/class="delta-good"/g).length, 2);
    assert.equal(svg.match(/class="delta-bad"/g).length, 1);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses more than 4 tiles", () => {
    const { status, stderr } = render({
      ...tiles,
      tiles: [...tiles.tiles, ...tiles.tiles],
    });
    assert.equal(status, 1);
    assert.match(stderr, /1 to 4 tiles/);
  });
});

const partners = {
  type: "scatter",
  title: "Quote volume against conversion, by partner",
  description:
    "Partner A has the most quotes and the best conversion; Partner E converts well on few quotes.",
  xTitle: "Quotes per month",
  yTitle: "Conversion",
  yUnit: "%",
  focus: ["Partner A"],
  points: [
    { name: "Partner A", x: 9000, y: 24, size: 400 },
    { name: "Partner B", x: 6000, y: 12, size: 150 },
    { name: "Partner C", x: 3000, y: 8, size: 60 },
    { name: "Partner D", x: 1500, y: 15, size: 40 },
    { name: "Partner E", x: 800, y: 22, size: 30 },
  ],
};

describe("scatter", () => {
  it("names every point, sizes bubbles by area, and passes the lint", () => {
    const { status, stderr, svgPath } = render(partners);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/<circle class="(point|point-focus)"/g).length, 5);
    assert.match(svg, />Partner E</);
    const radii = [
      ...svg.matchAll(/class="point[^"]*"[^>]* r="([\d.]+)"/g),
    ].map((m) => Number(m[1]));
    assert.ok(Math.abs((radii[0] / radii[1]) ** 2 - 400 / 150) < 0.05);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a size on some points only", () => {
    const points = partners.points.map((p, i) =>
      i ? p : { ...p, size: undefined },
    );
    const { status, stderr } = render({ ...partners, points });
    assert.equal(status, 1);
    assert.match(stderr, /every point or none/);
  });

  it("refuses more than 50 points", () => {
    const points = Array.from({ length: 51 }, (_, i) => ({
      name: `P${i}`,
      x: i,
      y: i,
    }));
    const { status, stderr } = render({ ...partners, focus: [], points });
    assert.equal(status, 1);
    assert.match(stderr, /at most 50 points/);
  });
});

const latency = {
  type: "box",
  title: "Billing latency by partner",
  description: "Partner B is slower and spreads wider than Partner A.",
  unit: "ms",
  groups: [
    { name: "Partner A", values: [100, 110, 120, 125, 130, 140, 150, 400] },
    { name: "Partner B", values: [150, 180, 200, 240, 260, 300, 340] },
  ],
};

describe("box", () => {
  it("writes the median and count of each group, marks outliers, and passes the lint", () => {
    const { status, stderr, svgPath } = render(latency);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.match(svg, />median 127.5 ms · n = 8</);
    assert.equal(svg.match(/class="outlier"/g).length, 1);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a group under 5 values", () => {
    const { status, stderr } = render({
      ...latency,
      groups: [{ name: "Tiny", values: [1, 2, 3] }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /Tiny: a box needs at least 5 values/);
  });
});

const days = Object.fromEntries(
  Array.from({ length: 90 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return [date, (i * 7) % 23];
  }),
);

const deploys = {
  type: "calendar",
  title: "Deployments per day, Q1 2026",
  description: "Deployments run every weekday; the busiest day saw 22.",
  from: "2026-01-01",
  to: "2026-03-31",
  values: days,
};

describe("calendar", () => {
  it("draws one cell per day, writes the busiest day and the scale, and passes the lint", () => {
    const { status, stderr, svgPath } = render(deploys);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/<rect class="cal-[0-3]"[^>]*><title>/g).length, 90);
    assert.match(svg, /Busiest day 2026-\d\d-\d\d: 22/);
    assert.match(svg, />Jan</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a range over one year", () => {
    const { status, stderr } = render({ ...deploys, to: "2027-03-31" });
    assert.equal(status, 1);
    assert.match(stderr, /at most 366 days/);
  });

  it("refuses a date outside the range", () => {
    const { status, stderr } = render({
      ...deploys,
      values: { ...days, "2026-05-01": 3 },
    });
    assert.equal(status, 1);
    assert.match(stderr, /2026-05-01 lies outside from and to/);
  });
});

const lines = {
  type: "treemap",
  title: "Premium by product line",
  description: "Home and Device make two thirds of the premium.",
  unit: "k€",
  focus: ["Home"],
  children: [
    { name: "Home", value: 4200 },
    { name: "Device", value: 2600 },
    { name: "Travel", value: 1400 },
    { name: "Pet", value: 900 },
    { name: "Legal", value: 600 },
    { name: "Others", value: 500 },
  ],
};

describe("treemap", () => {
  it("names every tile with its value and share, and passes the lint", () => {
    const { status, stderr, svgPath } = render(lines);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/<rect class="(tile-focus|tile-other)"/g).length, 6);
    assert.match(svg, />4,200 k€ · 41%</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("keeps tile areas proportional to values", () => {
    const { svgPath } = render(lines);
    const areas = [
      ...readFileSync(svgPath, "utf8").matchAll(
        /<rect class="tile-[a-z]+" x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)"/g,
      ),
    ].map((m) => (Number(m[1]) + 2) * (Number(m[2]) + 2));
    assert.ok(Math.abs(areas[0] / areas[1] - 4200 / 2600) < 0.05);
  });

  it("refuses a tile under 3% of the total", () => {
    const { status, stderr } = render({
      ...lines,
      children: [...lines.children, { name: "Bike", value: 100 }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /Bike under 3%/);
  });
});

describe("review guards", () => {
  it("keeps the waterfall axis on 0 when the running total goes negative", () => {
    const { status, stderr, svgPath } = render({
      ...bridge,
      start: { label: "2025", value: 100 },
      steps: [
        { label: "Loss", value: -150 },
        { label: "Gain", value: 80 },
      ],
    });
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    const [, y, height] = svg.match(
      /<rect class="slice" x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/,
    );
    const axis = svg.match(/<line class="axis" x1="\d+" y1="([\d.]+)"/)[1];
    assert.equal((Number(y) + Number(height)).toFixed(1), axis);
  });

  it("refuses a calendar date that is not a real YYYY-MM-DD day", () => {
    for (const date of ["2026-02-30", "2026-1-5"]) {
      const { status, stderr } = render({
        ...deploys,
        values: { ...days, [date]: 3 },
      });
      assert.equal(status, 1);
      assert.match(
        stderr,
        new RegExp(`${date}: a date must be a real day written YYYY-MM-DD`),
      );
    }
  });

  it("names a calendar month only where it has room", () => {
    const { svgPath } = render({
      ...deploys,
      from: "2026-01-28",
      values: { "2026-01-28": 2 },
    });
    const svg = readFileSync(svgPath, "utf8");
    assert.doesNotMatch(svg, />Jan</);
    assert.match(svg, />Feb</);
  });

  it("keeps the calendar scale coherent for a small maximum", () => {
    const { svgPath } = render({
      ...deploys,
      values: { "2026-01-02": 1, "2026-01-05": 0 },
    });
    const svg = readFileSync(svgPath, "utf8");
    assert.doesNotMatch(svg, />\d+ to \d+</);
    assert.match(svg, /<rect class="cal-3"[^>]*><title>2026-01-02: 1</);
  });

  it("refuses a donut in % whose values do not add up to 100", () => {
    const { status, stderr } = render({
      ...market,
      series: [{ name: "Share", values: [30, 30, 20, 5, 5] }],
    });
    assert.equal(status, 1);
    assert.match(stderr, /add up to 90%, not 100%/);
  });

  it("refuses Stacey zones or axis labels that are not 4", () => {
    for (const extra of [
      { zones: ["A", "B", "C", "D", "E"] },
      { axisLabels: ["A", "B"] },
    ]) {
      const { status, stderr } = render({ ...stacey, ...extra });
      assert.equal(status, 1);
      assert.match(stderr, /exactly 4/);
    }
  });

  it("refuses scatter names that would overlap", () => {
    const { status, stderr } = render({
      ...partners,
      points: [
        { name: "Partner A", x: 5000, y: 10 },
        { name: "Partner B", x: 5010, y: 10.1 },
        { name: "Partner C", x: 5020, y: 10.2 },
        { name: "Partner D", x: 9000, y: 30 },
      ],
    });
    assert.equal(status, 1);
    assert.match(stderr, /Partner [ABC] and Partner [ABC] names overlap/);
  });

  it("keeps scatter bubbles inside the plot", () => {
    const { svgPath } = render({
      ...partners,
      points: partners.points.map((p, i) =>
        i ? p : { ...p, x: 10000, y: 25 },
      ),
    });
    const svg = readFileSync(svgPath, "utf8");
    const titleY = Number(
      svg.match(/<text class="muted" x="[\d.]+" y="([\d.]+)">↑/)[1],
    );
    for (const [, cy, r] of svg.matchAll(
      /<circle class="point[^"]*" cx="[\d.]+" cy="([\d.]+)" r="([\d.]+)"/g,
    ))
      assert.ok(Number(cy) - Number(r) > titleY);
  });

  it("refuses unknown or badly typed fields", () => {
    const cases = [
      [
        { ...tiles, tiles: [{ ...tiles.tiles[2], better: "Down" }] },
        /better must be up or down/,
      ],
      [
        {
          ...slaBullets,
          bands: [
            { to: "90", label: "Poor" },
            { to: 100, label: "Good" },
          ],
        },
        /bands must climb/,
      ],
      [{ ...models, max: 0 }, /max must be a number above min/],
    ];
    for (const [spec, error] of cases) {
      const { status, stderr } = render(spec);
      assert.equal(status, 1);
      assert.match(stderr, error);
    }
  });
});

const quoteStorm = {
  type: "eventstorming",
  title: "Quote to policy, process EventStorming",
  description:
    "A partner requests a quote; billing reacts to it, and a hotspot asks what happens when the grid is stale.",
  flow: [
    {
      kind: "command",
      text: "Request a quote",
      actor: "Partner",
      readModel: "Price grid",
      system: "Partner API",
    },
    {
      kind: "event",
      text: "Quote requested",
      hotspot: "What if the grid is stale?",
    },
    { kind: "policy", text: "Whenever a quote is requested, price it" },
    { kind: "command", text: "Price the quote", system: "BillingAPI" },
    { kind: "event", text: "Quote priced" },
    { kind: "command", text: "Accept the quote", actor: "Customer" },
    { kind: "event", text: "Policy issued" },
  ],
};

describe("eventstorming", () => {
  it("draws each sticky note with its kind written, people for actors, a legend, and passes the lint", () => {
    const { status, stderr, svgPath } = render(quoteStorm);
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.equal(svg.match(/<rect class="es-event"/g).length, 3 + 1);
    assert.equal(svg.match(/<rect class="es-command"/g).length, 3 + 1);
    assert.equal(svg.match(/<g class="es-person"/g).length, 2 + 1);
    assert.match(svg, />Hotspot</);
    assert.match(svg, />Read model</);
    assert.match(svg, />Partner</);
    assert.deepEqual(lint(svgPath), []);
  });

  it("refuses a flow that breaks the grammar", () => {
    const flow = [
      { kind: "command", text: "Request a quote" },
      { kind: "command", text: "Price the quote" },
    ];
    const { status, stderr } = render({ ...quoteStorm, flow });
    assert.equal(status, 1);
    assert.match(stderr, /command → command breaks the grammar/);
  });

  it("refuses an actor on an event", () => {
    const flow = [
      { kind: "command", text: "Request a quote" },
      { kind: "event", text: "Quote requested", actor: "Partner" },
    ];
    const { status, stderr } = render({ ...quoteStorm, flow });
    assert.equal(status, 1);
    assert.match(
      stderr,
      /Quote requested: actor and readModel go on a command/,
    );
  });

  it("refuses a note too long for its sticky", () => {
    const flow = [
      {
        kind: "event",
        text: "A domain event whose name runs on and on until it no longer fits on one sticky note at all",
      },
    ];
    const { status, stderr } = render({ ...quoteStorm, flow });
    assert.equal(status, 1);
    assert.match(stderr, /does not fit on a sticky note/);
  });

  it("refuses more than 15 notes on the timeline", () => {
    const flow = Array.from({ length: 16 }, (_, i) => ({
      kind: "event",
      text: `Event ${i}`,
    }));
    const { status, stderr } = render({ ...quoteStorm, flow });
    assert.equal(status, 1);
    assert.match(stderr, /at most 15 notes/);
  });

  it("prints the flow as a table", () => {
    const { stdout } = render(quoteStorm, "--table");
    assert.match(
      stdout,
      /\| 1 \| Command \| Request a quote \| Partner \| Price grid \| Partner API \| +\|/,
    );
  });
});

describe("webp", () => {
  it("writes one WebP per theme, only when asked", async (t) => {
    let chromium;
    try {
      ({ chromium } = await importTool("playwright"));
    } catch (error) {
      return t.skip(error.message);
    }
    const installed = await chromium.launch().then(
      (browser) => browser.close().then(() => true),
      () => false,
    );
    if (!installed)
      return t.skip(
        "the Playwright browser is not installed: mise exec -C <skill-dir> -- playwright install chromium-headless-shell",
      );
    const plain = render(quoteStorm);
    assert.equal(plain.status, 0, plain.stderr);
    assert.doesNotMatch(plain.stdout, /\.webp/);
    const { status, stderr, stdout, svgPath } = render(quoteStorm, "--webp");
    assert.equal(status, 0, stderr);
    for (const theme of ["light", "dark"]) {
      const webp = readFileSync(svgPath.replace(/\.svg$/, `-${theme}.webp`));
      assert.equal(webp.subarray(0, 4).toString(), "RIFF");
      assert.equal(webp.subarray(8, 12).toString(), "WEBP");
      assert.match(stdout, new RegExp(`chart-${theme}\\.webp`));
    }
  });
});

describe("second review guards", () => {
  const calendarOf = (values) => ({
    type: "calendar",
    title: "Load",
    description: "Load per day.",
    from: "2026-01-05",
    to: "2026-01-11",
    values,
  });

  it("gives the busiest decimal day the top level, and starts the legend above 0", () => {
    const { status, stderr, svgPath } = render(
      calendarOf({ "2026-01-05": 2.1, "2026-01-06": 0.1, "2026-01-07": 0 }),
    );
    assert.equal(status, 0, stderr);
    const svg = readFileSync(svgPath, "utf8");
    assert.match(svg, /<rect class="cal-3"[^>]*><title>2026-01-05: 2\.1</);
    assert.match(svg, />up to 0\.7</);
    assert.doesNotMatch(svg, />0 to /);
  });

  it("refuses an actor name wider than its note", () => {
    const flow = [
      {
        kind: "command",
        text: "Request a quote",
        actor: "Underwriting team lead",
      },
      { kind: "event", text: "Quote requested" },
    ];
    const { status, stderr } = render({ ...quoteStorm, flow });
    assert.equal(status, 1);
    assert.match(
      stderr,
      /Underwriting team lead: an actor name must fit under its note/,
    );
  });

  it("moves a scatter name off a neighbouring bubble", () => {
    const points = [
      { name: "Partner A", x: 5000, y: 10, size: 1 },
      { name: "Partner B", x: 5600, y: 10, size: 400 },
      { name: "Partner C", x: 0, y: 0, size: 1 },
      { name: "Partner D", x: 10000, y: 30, size: 1 },
    ];
    const { status, stderr, svgPath } = render({
      ...partners,
      focus: [],
      points,
    });
    assert.equal(status, 0, stderr);
    assert.match(
      readFileSync(svgPath, "utf8"),
      /<text class="end"[^>]*>Partner A</,
    );
  });

  it("escapes a pipe in an EventStorming table cell", () => {
    const flow = [
      { kind: "event", text: "Quote requested", hotspot: "Grid A | Grid B?" },
    ];
    const { stdout } = render({ ...quoteStorm, flow }, "--table");
    assert.match(stdout, /Grid A \\\| Grid B\?/);
  });

  it("says how to install the browser when --webp cannot launch it", async (t) => {
    try {
      await importTool("playwright");
    } catch (error) {
      return t.skip(error.message);
    }
    const path = join(directory, "chart.json");
    writeFileSync(path, JSON.stringify(quoteStorm));
    const run = spawnSync(process.execPath, [CHART, path, "--webp"], {
      encoding: "utf8",
      env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: directory },
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /playwright install chromium-headless-shell/);
    assert.doesNotMatch(run.stderr, /at launchBrowser/);
  });
});
