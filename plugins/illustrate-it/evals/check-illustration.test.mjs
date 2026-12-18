import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { lint } from "../skills/illustrate-it/scripts/check-illustration.mjs";

const LEGACY =
  "png apng jpg jpeg jpe jfif pjpeg gif bmp tif tiff ico heic heif avif mp4 m4v mov avi wmv flv mpg mpeg 3gp mkv ogv".split(
    " ",
  );
const directory = mkdtempSync(join(tmpdir(), "check-illustration-"));
after(() => rmSync(directory, { recursive: true, force: true }));

const lintDoc = (body) => {
  const path = join(directory, "doc.md");
  writeFileSync(path, `# Doc\n\n${body}\n`);
  return lint(path);
};

describe("legacy media in a doc", () => {
  for (const extension of LEGACY)
    it(`refuses a .${extension} Markdown image`, () => {
      const problems = lintDoc(`![The claim](images/picture.${extension})`);
      assert.equal(problems.length, 1);
      assert.match(problems[0], new RegExp(`\\.${extension} in a doc`));
    });

  it("refuses legacy media in img, video and source tags, any case, with a query string", () => {
    const problems = lintDoc(
      [
        '<img src="shot.JPG?raw=true" alt="A screenshot">',
        '<video src="demo.mp4"></video>',
        '<source srcset="hero.png" type="image/png">',
      ].join("\n"),
    );
    assert.equal(problems.length, 3);
  });

  it("accepts WebP, SVG and WebM, and ignores inline code", () => {
    const problems = lintDoc(
      [
        "![The flow](flow.webp)",
        '<img src="shape.svg" alt="The shape">',
        '<video src="demo.webm"></video>',
        "Write `![x](a.png)` to embed.",
      ].join("\n"),
    );
    assert.deepEqual(problems, []);
  });
});

describe("diagram types", () => {
  const diagram = (type) =>
    [
      "```mermaid",
      type,
      "  accTitle: A title",
      "  accDescr: The claim.",
      "```",
    ].join("\n");
  const ROUTED =
    "flowchart flowchart-elk graph sequenceDiagram stateDiagram stateDiagram-v2 erDiagram classDiagram classDiagram-v2 timeline gantt quadrantChart xychart xychart-beta gitGraph".split(
      " ",
    );
  const UNROUTED =
    "mindmap journey block-beta architecture-beta C4Context kanban packet-beta requirementDiagram".split(
      " ",
    );

  for (const type of UNROUTED)
    it(`refuses ${type}, which no row of the picker routes to`, () => {
      assert.ok(
        lintDoc(diagram(type)).some((problem) =>
          /no row of SKILL\.md section 2 routes to/.test(problem),
        ),
      );
    });

  for (const [type, spec] of [
    ["radar-beta", "radar"],
    ["treemap-beta", "treemap"],
  ])
    it(`redirects ${type} to the chart.mjs ${spec} spec`, () => {
      assert.ok(
        lintDoc(diagram(type)).some((problem) =>
          new RegExp(`\`chart\\.mjs\` \`${spec}\` spec`).test(problem),
        ),
      );
    });

  for (const type of ROUTED)
    it(`accepts ${type}`, () => {
      assert.ok(
        !lintDoc(diagram(type)).some((problem) => /routes to/.test(problem)),
      );
    });

  it("applies the flowchart label budget to flowchart-elk", () => {
    const problems = lintDoc(
      diagram('flowchart-elk LR\n  a["One two three four five"]'),
    );
    assert.ok(problems.some((problem) => /words/.test(problem)));
  });

  it("applies the xychart-beta palette check to xychart", () => {
    const problems = lintDoc(diagram("xychart"));
    assert.ok(problems.some((problem) => /plotColorPalette/.test(problem)));
  });

  it("gives a redirected type one message only", () => {
    assert.equal(
      lintDoc(diagram("pie")).filter((problem) => /`pie`/.test(problem)).length,
      1,
    );
  });

  it("does not name a type for an empty block", () => {
    assert.ok(
      !lintDoc(["```mermaid", "```"].join("\n")).some((problem) =>
        /routes to/.test(problem),
      ),
    );
  });
});

describe("change diagram palette", () => {
  it("accepts the code and domain kinds of a change diagram", () => {
    const problems = lintDoc(
      [
        "```mermaid",
        "flowchart LR",
        "  accTitle: Get quote",
        "  accDescr: The use case reads the new Postgres reader.",
        '  useCase[["Get a quote<br/>GetQuoteUseCase"]] -->|"＋ reads"| rule{{"Cleaned input<br/>CleanedPayload"}}',
        "  classDef code fill:#8957E526,stroke:#8957E5,stroke-width:1.5px,rx:6,ry:6",
        "  classDef domain fill:#0E8A8A26,stroke:#0E8A8A,stroke-width:1.5px,rx:6,ry:6",
        "  class useCase code",
        "  class rule domain",
        "```",
      ].join("\n"),
    );
    assert.deepEqual(problems, []);
  });
});
