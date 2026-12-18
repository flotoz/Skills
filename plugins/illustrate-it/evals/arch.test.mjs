import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, describe, it } from "node:test";
import {
  geometryProblems,
  layout,
  render,
  segmentsCross,
  textWidth,
  validate,
} from "../skills/illustrate-it/scripts/arch.mjs";
import { lint } from "../skills/illustrate-it/scripts/check-illustration.mjs";
import { importTool } from "../skills/illustrate-it/scripts/mise-tool.mjs";

const ensureElk = async (t) => {
  try {
    await importTool("elkjs", "lib/elk.bundled.js");
    return true;
  } catch (error) {
    t.skip(error.message);
    return false;
  }
};

const here = dirname(fileURLToPath(import.meta.url));
const example = JSON.parse(
  readFileSync(
    join(
      here,
      "../skills/illustrate-it/references/patterns/architectures/quote-request-path.json",
    ),
    "utf8",
  ),
);
const directory = mkdtempSync(join(tmpdir(), "arch-"));
after(() => rmSync(directory, { recursive: true, force: true }));

const node = (id, extra = {}) => ({ id, label: id, role: "compute", ...extra });
const spec = (extra = {}) => ({
  title: "T",
  description: "D",
  nodes: [node("a"), node("b")],
  edges: [{ from: "a", to: "b", label: "calls" }],
  ...extra,
});
const box = (x, y, width = 100, height = 50) => ({ x, y, width, height });

describe("spec validation", () => {
  it("accepts the pattern example", () =>
    assert.doesNotThrow(() => validate(example)));

  const refusals = {
    "a missing claim": spec({ description: "" }),
    "more than 15 nodes": spec({
      nodes: Array.from({ length: 16 }, (_, i) => node(`n${i}`)),
      edges: [],
    }),
    "two focuses": spec({
      nodes: [node("a", { focus: true }), node("b", { focus: true })],
    }),
    "an unknown role": spec({
      nodes: [node("a", { role: "service" }), node("b")],
    }),
    "an unlabelled edge": spec({ edges: [{ from: "a", to: "b" }] }),
    "an edge to an unknown node": spec({
      edges: [{ from: "a", to: "z", label: "calls" }],
    }),
    "a node in an unknown zone": spec({
      nodes: [node("a", { zone: "z" }), node("b")],
    }),
    "zones that are each other's parent": spec({
      zones: [
        { id: "x", label: "X", parent: "y" },
        { id: "y", label: "Y", parent: "x" },
      ],
    }),
    "a zone that is its own parent": spec({
      zones: [{ id: "x", label: "X", parent: "x" }],
    }),
    "an unknown theme": spec({ themes: ["Dark"] }),
    "a scale that is not a positive number": spec({ scale: 0 }),
  };
  for (const [reason, refused] of Object.entries(refusals))
    it(`refuses ${reason}`, () => assert.throws(() => validate(refused)));
});

describe("segment crossing", () => {
  it("sees two segments that cross", () =>
    assert.ok(
      segmentsCross(
        [
          { x: 0, y: 5 },
          { x: 10, y: 5 },
        ],
        [
          { x: 5, y: 0 },
          { x: 5, y: 10 },
        ],
      ),
    ));
  it("ignores two segments that share an end", () =>
    assert.ok(
      !segmentsCross(
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        [
          { x: 10, y: 0 },
          { x: 10, y: 10 },
        ],
      ),
    ));
  it("ignores parallel segments", () =>
    assert.ok(
      !segmentsCross(
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        [
          { x: 0, y: 5 },
          { x: 10, y: 5 },
        ],
      ),
    ));
});

describe("text width", () => {
  it("gives wide capitals more room than narrow letters", () =>
    assert.ok(textWidth("WWWW", "name") > 2 * textWidth("iiii", "name")));
  it("gives a wide character two monospace cells", () =>
    assert.equal(textWidth("表", "mono"), 2 * textWidth("a", "mono")));
});

describe("geometry lint", () => {
  const placed = (boxes, edges) => ({
    width: 400,
    height: 300,
    boxes: new Map(Object.entries(boxes)),
    edges,
  });
  const codes = (problems) => problems.map((problem) => problem.split(" ")[0]);

  it("flags overlapping nodes", () => {
    const problems = geometryProblems(
      spec({ edges: [] }),
      placed({ a: box(0, 0), b: box(50, 20) }, []),
    );
    assert.deepEqual(codes(problems), ["ARCH-NODE-OVERLAP"]);
  });

  it("flags an edge that runs through a node", () => {
    const three = spec({ nodes: [node("a"), node("b"), node("c")] });
    const edge = {
      from: "a",
      to: "b",
      points: [
        { x: 100, y: 25 },
        { x: 400, y: 25 },
      ],
    };
    const problems = geometryProblems(
      three,
      placed({ a: box(0, 0), b: box(400, 0), c: box(200, 0) }, [edge]),
    );
    assert.ok(codes(problems).includes("ARCH-EDGE-THROUGH-NODE"));
  });

  it("flags two edges that cross and a label sitting on an edge", () => {
    const four = spec({ nodes: [node("a"), node("b"), node("c"), node("d")] });
    const across = {
      from: "a",
      to: "b",
      points: [
        { x: 0, y: 150 },
        { x: 300, y: 150 },
      ],
      label: { text: "x", x: 140, y: 100, width: 20, height: 16 },
    };
    const down = {
      from: "c",
      to: "d",
      points: [
        { x: 150, y: 60 },
        { x: 150, y: 260 },
      ],
    };
    const boxes = {
      a: box(-100, 125),
      b: box(300, 125),
      c: box(100, 10),
      d: box(100, 260),
    };
    const problems = codes(
      geometryProblems(four, placed(boxes, [across, down])),
    );
    assert.ok(problems.includes("ARCH-EDGE-CROSSING"));
    assert.ok(problems.includes("ARCH-LABEL-ON-EDGE"));
  });
});

describe("zone labels", () => {
  it("flags an edge drawn across a zone title", async (t) => {
    if (!(await ensureElk(t))) return;
    const zoned = spec({
      zones: [{ id: "z", label: "Messaging", kind: "group" }],
      nodes: [node("a"), node("b", { zone: "z" })],
    });
    const placed = await layout(zoned);
    const title = {
      x: placed.boxes.get("z").x + 16,
      y: placed.boxes.get("z").y + 16,
    };
    placed.edges[0].points = [
      { x: title.x - 8, y: title.y },
      { x: title.x + 40, y: title.y },
    ];
    assert.ok(
      geometryProblems(zoned, placed).some((problem) =>
        problem.startsWith("ARCH-EDGE-THROUGH-ZONE-LABEL"),
      ),
    );
  });
});

describe("rendering", () => {
  it("writes no file name in the SVG comment, so a -- in it cannot break the XML", async (t) => {
    if (!(await ensureElk(t))) return;
    const named = { ...spec(), source: "billing--v2.json" };
    const svg = render(named, await layout(named));
    assert.ok(!/<!--(?:(?!-->)[\s\S])*--(?!>)/.test(svg));
  });

  it("keeps the focus pill inside the rounded border of an external node", async (t) => {
    if (!(await ensureElk(t))) return;
    const external = spec({
      nodes: [node("a", { role: "external", focus: true }), node("b")],
    });
    const placed = await layout(external);
    const svg = render(external, placed);
    const box = svg
      .match(
        /<rect class="r-external focus" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)"/,
      )
      .slice(1)
      .map(Number);
    const [x, y, width, , radius] = box;
    const [pillX, pillY, pillWidth] = svg
      .match(/<rect class="pill" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/)
      .slice(1)
      .map(Number);
    const right = pillX + pillWidth;
    const centre = { x: x + width - radius, y: y + radius };
    assert.ok(
      Math.hypot(right - centre.x, pillY - centre.y) <= radius - 2 ||
        right <= centre.x,
    );
  });
});

describe("rendering the pattern example", () => {
  it("lays it out with no geometry problem and an SVG that passes the lint", async (t) => {
    if (!(await ensureElk(t))) return;
    const placed = await layout(example);
    assert.deepEqual(geometryProblems(example, placed), []);
    const path = join(directory, "example.svg");
    writeFileSync(path, render(example, placed));
    assert.deepEqual(lint(path), []);
  });
});
