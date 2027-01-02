import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
  checkThumbnails,
  main,
} from "../../skills/create-video/scripts/make_thumbnails.mjs";

let chromiumPath;
try {
  const { chromium } = await import(
    new URL(
      "../../skills/create-video/scripts/node_modules/playwright/index.mjs",
      import.meta.url,
    ).href
  );
  chromiumPath = chromium.executablePath();
} catch {
  chromiumPath = undefined;
}
const skip = !chromiumPath || !existsSync(chromiumPath);

const figure = { layout: "figure", value: "x10", text: "more *blue*" };
const compare = {
  layout: "compare",
  sides: [
    { label: "Noon", value: "blue" },
    { label: "Evening", value: "red" },
  ],
};
const spec = (...variants) => ({ title: "Why is the sky blue?", variants });

describe("make_thumbnails", () => {
  let dir;
  before(() => (dir = mkdtempSync(join(tmpdir(), "thumbs-"))));
  after(() => rmSync(dir, { recursive: true, force: true }));

  it("refuses an incomplete file and a picture without its credit", () => {
    writeFileSync(join(dir, "sky.png"), "");
    const check =
      (...variants) =>
      () =>
        checkThumbnails(spec(...variants), dir);
    assert.deepEqual(check(figure, compare)(), []);
    assert.throws(check(), /1 to 3/);
    assert.throws(check({ layout: "poster" }), /layout/);
    assert.throws(check({ ...figure, value: "" }), /value/);
    const picture = { layout: "picture", src: "sky.png", text: "Violet" };
    assert.throws(check(picture), /credit/);
    assert.throws(check({ ...picture, src: "no.png" }), /not found/);
  });

  it("warns when the words repeat the title or the variants are one idea", () => {
    const warn = (...variants) =>
      checkThumbnails(spec(...variants), dir).join("\n");
    assert.match(warn(figure, { ...figure, text: "other" }), /same thing/);
    assert.match(
      warn({ ...figure, text: "the sky is blue" }).concat(
        warn({ ...figure, text: "one two three four five six" }),
      ),
      /at most/,
    );
  });

  it(
    "writes large pictures and a sheet, and refuses tiny words",
    { skip },
    async () => {
      const input = join(dir, "thumbnails.json");
      const out = join(dir, "out");
      writeFileSync(input, JSON.stringify(spec(figure, compare)));
      assert.equal(await main([input, out]), 0);
      const png = readFileSync(join(out, "thumbnail-a.png"));
      assert.deepEqual(
        [png.readUInt32BE(16), png.readUInt32BE(20)],
        [3840, 2160],
      );
      assert.ok(existsSync(join(out, "thumbnails-sheet.png")));
      const long =
        "an endless sentence that nobody can read on a phone ".repeat(4);
      writeFileSync(input, JSON.stringify(spec({ ...figure, text: long })));
      assert.equal(await main([input, out]), 1);
    },
  );
});
