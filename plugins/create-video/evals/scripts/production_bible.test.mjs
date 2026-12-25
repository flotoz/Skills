import { strict as assert } from "node:assert";
import {
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  approveBible,
  formatPrompt,
  readBible,
  runCli,
} from "../../skills/create-video/scripts/production_bible.mjs";

const BIBLE = {
  name: "Garden robot",
  characters: [
    { name: "Pip", description: "small robot, copper patch on the left chest" },
    { name: "Owl", description: "barn owl, notch in the left wing" },
  ],
  world: "abandoned Victorian greenhouse",
  style: "stylized 3D animated feature look",
  lightAndColor: "low morning sun, #7FA075 #B87333",
  camera: "35 mm, robot eye level",
  continuity: "copper patch, amber eyes",
  exclude: "text, watermark, extra characters",
  sheet: "sheet.png",
};

describe("production_bible", () => {
  let dir;
  const save = (bible) =>
    writeFileSync(join(dir, "bible.json"), JSON.stringify(bible));

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "bible-"));
    save(BIBLE);
    writeFileSync(join(dir, "sheet.png"), "sheet-v1");
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("prints every line and every character", () => {
    const prompt = formatPrompt(BIBLE);
    for (const text of ["Pip", "notch in the left wing", "WORLD:", "EXCLUDE:"])
      assert.ok(prompt.includes(text), text);
  });

  it("refuses an unapproved bible unless drafting, then accepts it once approved", () => {
    assert.match(readBible(dir).error, /not approved/);
    assert.equal(readBible(dir, { draft: true }).error, undefined);
    assert.equal(approveBible(dir, "2026-01-05").error, undefined);
    const { bible, error } = readBible(dir);
    assert.equal(error, undefined);
    assert.equal(bible.approval.date, "2026-01-05");
  });

  it("detects a sheet or text changed after approval, but not a reformatted file", () => {
    approveBible(dir, "2026-01-05");
    const approved = JSON.parse(readFileSync(join(dir, "bible.json"), "utf8"));
    writeFileSync(
      join(dir, "bible.json"),
      JSON.stringify(
        Object.fromEntries(Object.entries(approved).reverse()),
        null,
        4,
      ),
    );
    assert.equal(readBible(dir).error, undefined);

    save({ ...approved, world: "a beach" });
    assert.match(readBible(dir).error, /The text changed since/);

    save(approved);
    writeFileSync(join(dir, "sheet.png"), "sheet-v2");
    assert.match(readBible(dir).error, /The sheet changed since/);
  });

  it("rejects missing fields, a missing sheet and a sheet outside the folder", () => {
    save({ ...BIBLE, world: " ", characters: [] });
    const { error } = readBible(dir, { draft: true });
    assert.match(error, /world/);
    assert.match(error, /characters/);

    save({ ...BIBLE, sheet: "../sheet.png" });
    assert.match(approveBible(dir).error, /file name/);

    save(BIBLE);
    renameSync(join(dir, "sheet.png"), join(dir, "other.png"));
    assert.equal(readBible(dir, { draft: true }).error, undefined);
    assert.match(approveBible(dir).error, /sheet not found/);
  });

  it("returns exit codes from the CLI", () => {
    assert.equal(runCli([]), 1);
    assert.equal(runCli(["prompt", dir]), 1);
    assert.equal(runCli(["prompt", dir, "--draft"]), 0);
    assert.equal(runCli(["approve", dir]), 0);
    assert.equal(runCli(["prompt", dir]), 0);
    assert.equal(runCli(["prompt", dir, "--force"]), 1);
    assert.equal(runCli(["prompt", join(dir, "nope")]), 1);
  });
});
