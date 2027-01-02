import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
  compareEpisodes,
  readEpisode,
  runCli,
  sameOrder,
} from "../../skills/create-video/scripts/check_series.mjs";

const film = (title, scenes, chapters = ["One", "Two"]) => ({
  title,
  chapters: chapters.map((name, c) => ({
    title: name,
    scenes: scenes
      .filter((_, i) => i % chapters.length === c)
      .map(([say, type, src]) => ({ say, show: { type, src } })),
  })),
});
const SKY = [
  ["Why is the sky blue at noon?", "title"],
  ["Short waves bounce on the air far more often.", "steps"],
  ["Our eye sees less of the violet light.", "bars"],
  ["In the evening the light crosses more air.", "line"],
  ["Only the red is left at the end.", "image", "a.jpg"],
  ["See you next week.", "title"],
];
const BREAD = [
  ["A loaf costs more than a litre of milk.", "number"],
  ["Flour is only a small part of the price.", "share"],
  ["Most of it pays people who work at night.", "document"],
  ["Energy took the second place two years ago.", "compare"],
  ["The baker keeps a few cents of it.", "map"],
  ["See you next week.", "title"],
];

describe("check_series", () => {
  let dir;
  const write = (name, data) => {
    const path = join(dir, `${name}.json`);
    writeFileSync(path, JSON.stringify(data));
    return path;
  };
  before(() => (dir = mkdtempSync(join(tmpdir(), "series-"))));
  after(() => rmSync(dir, { recursive: true, force: true }));

  it("finds everything that comes back in a copy", () => {
    const one = readEpisode(write("one", film("Sky", SKY)));
    const result = compareEpisodes(one, one);
    for (const key of ["opening", "outline", "order", "text", "files"]) {
      assert.equal(result[key], 1, key);
    }
  });

  it("accepts another subject that keeps the same outro", () => {
    const one = readEpisode(write("one", film("Sky", SKY)));
    const two = readEpisode(
      write("two", film("Bread", BREAD, ["Price", "Night"])),
    );
    const result = compareEpisodes(two, one);
    assert.ok(result.opening < 0.6);
    assert.ok(result.order < 0.8);
    assert.equal(result.text, 0);
    assert.equal(result.outline, 0);
  });

  it("knows a picture again in the folder of another episode", () => {
    const episode = (name, picture) => {
      mkdirSync(join(dir, name));
      writeFileSync(join(dir, name, "a.jpg"), picture);
      return readEpisode(write(`${name}/film`, film("Sky", SKY)));
    };
    const one = episode("one", "the sky");
    assert.equal(compareEpisodes(episode("copy", "the sky"), one).files, 1);
    assert.equal(compareEpisodes(episode("other", "a cloud"), one).files, 0);
  });

  it("compares orders, and refuses a wrong file", () => {
    assert.equal(sameOrder(["a", "b"], ["a", "b"]), 1);
    assert.equal(sameOrder(["a", "b"], ["c", "d"]), 0);
    const good = write("good", film("Sky", SKY));
    assert.equal(runCli([good, good]), 0);
    assert.equal(runCli([good]), 1);
    assert.equal(runCli([good, join(dir, "none.json")]), 1);
    assert.equal(runCli([good, write("bad", { title: "No scene" })]), 1);
  });
});
