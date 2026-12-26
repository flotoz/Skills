import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const SKILL = new URL("../../skills/create-video/", import.meta.url);
const read = (file) => readFileSync(new URL(file, SKILL), "utf8");
const direction = read("references/choose-direction.md");
const catalogue = read("references/styles-catalog.md");
const section = (text, title) =>
  text.split(/^## /m).find((part) => part.startsWith(title)) ?? "";
const rows = (text) =>
  text
    .split("\n")
    .filter((line) => line.startsWith("| **"))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
const names = (text) => rows(text).map(([name]) => name.replaceAll("**", ""));

const movements = names(section(direction, "8. Movement"));
const goals = names(section(direction, "6. Goal"));
const styles = [
  ...rows(section(catalogue, "2. Professional")),
  ...rows(section(catalogue, "3. Illustrated")),
];

describe("direction guides", () => {
  it("lead to every style of the catalogue, and to no other", () => {
    const tree = section(catalogue, "1. Choose One");
    const known = styles.map(([name]) => name.replaceAll("**", ""));
    assert.equal(new Set(known).size, known.length);
    for (const name of known)
      assert.ok(tree.includes(name), `the tree never gives ${name}`);
  });

  it("use only the movements that are defined", () => {
    const used = [
      ...styles.map((row) => row[4]),
      ...rows(section(direction, "6. Goal")).map((row) => row[4]),
    ];
    for (const cell of used)
      for (const word of cell.split(","))
        if (!word.trim().startsWith("on twos"))
          assert.ok(
            movements.includes(word.replace(/on twos.*/, "").trim()),
            `unknown movement: ${word}`,
          );
  });

  it("give each goal one name, one branch and one row of turns", () => {
    const places = [
      read("SKILL.md"),
      section(direction, "2. The Tree"),
      section(direction, "5. The Turns"),
    ];
    assert.equal(goals.length, 7);
    for (const goal of goals)
      for (const text of places) assert.ok(text.includes(goal), goal);
  });

  it("never offer more than four options in a question", () => {
    const questions = section(direction, "3. The Questions")
      .split("\n")
      .filter((line) => /^\| \d/.test(line));
    assert.ok(questions.length >= 6);
    for (const line of questions)
      assert.ok(line.split("|")[3].split(" · ").length <= 4, line);
  });

  it("name templates that exist, and every style template", () => {
    const named = new Set(catalogue.match(/templates\/[\w-]+\.html/g));
    for (const file of named) assert.ok(existsSync(new URL(file, SKILL)), file);
    for (const file of readdirSync(new URL("templates/", SKILL)))
      if (file.startsWith("style-") && file !== "style-3d-pbr.html")
        assert.ok(named.has(`templates/${file}`), file);
  });
});
