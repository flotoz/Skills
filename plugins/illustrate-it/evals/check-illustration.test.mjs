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
