#!/usr/bin/env node
// Compares a new episode with the earlier ones of the same channel, and says what
// comes back: sentences, opening, outline, order and kind of pictures, files.
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  realpathSync,
  statSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE =
  "Usage: node check_series.mjs <new/film.json> <earlier/film.json> [more earlier films...]";
// Starting points from practice, not figures of a platform.
const LIMITS = {
  opening: 0.6,
  outline: 0.5,
  order: 0.8,
  text: 0.1,
  files: 0.3,
};
const MIN_SENTENCE_WORDS = 5;
const MIN_SCENES = 5;
const SAMPLE_BYTES = 1024 * 1024;

const wordsOf = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .match(/[\p{L}\d]+/gu) ?? [];

const sentencesOf = (text) =>
  text.split(/(?<=[.!?…])\s+/).filter((part) => wordsOf(part).length);

// Share of the shorter list found in the other, each item used once.
function overlap(a, b) {
  const left = [...b];
  const shared = a.filter((item) => {
    const at = left.indexOf(item);
    return at !== -1 && left.splice(at, 1);
  });
  return a.length && b.length
    ? shared.length / Math.min(a.length, b.length)
    : 0;
}

// 1 when two lists are the same, in the same order.
export function sameOrder(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  a.forEach((item, i) => {
    const next = [i + 1];
    b.forEach((other, j) => {
      next.push(
        Math.min(
          row[j + 1] + 1,
          next[j] + 1,
          row[j] + (item === other ? 0 : 1),
        ),
      );
    });
    row = next;
  });
  return 1 - row.at(-1) / Math.max(a.length, b.length, 1);
}

// What a file holds, not where it is: each episode has its own folder. The size and
// the first megabyte are enough to know a video again. A folder of frames counts
// by its first file.
function contentOf(path) {
  if (!existsSync(path)) {
    return path;
  }
  const stats = statSync(path);
  if (stats.isDirectory()) {
    const [first] = readdirSync(path).sort();
    return first ? contentOf(join(path, first)) : path;
  }
  const sample = Buffer.alloc(Math.min(stats.size, SAMPLE_BYTES));
  const file = openSync(path, "r");
  try {
    readSync(file, sample, 0, sample.length, 0);
  } finally {
    closeSync(file);
  }
  return `${stats.size}:${createHash("sha256").update(sample).digest("hex")}`;
}

function filesIn(node, dir) {
  if (!node || typeof node !== "object") {
    return [];
  }
  return Object.entries(node).flatMap(([key, value]) =>
    ["src", "frames"].includes(key) && typeof value === "string"
      ? [contentOf(resolve(dir, value))]
      : filesIn(value, dir),
  );
}

export function readEpisode(path) {
  if (!existsSync(path)) {
    throw new Error(`file not found: ${path}`);
  }
  const film = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  const scenes = (film.chapters ?? []).flatMap(
    (chapter) => chapter.scenes ?? [],
  );
  if (!scenes.length || scenes.some((scene) => !scene.say)) {
    throw new Error(
      `${path} is not a film.json: it needs chapters, scenes and "say"`,
    );
  }
  const dir = dirname(resolve(path));
  return {
    name: film.title ?? basename(path),
    sentences: sentencesOf(scenes.map((scene) => scene.say).join(" ")),
    outline: film.chapters
      .map((c) => wordsOf(c.title ?? "").join(" "))
      .filter(Boolean),
    pictures: scenes.map((scene) => scene.show?.type ?? "none"),
    files: [
      ...new Set(
        filesIn(
          scenes.map((scene) => scene.show),
          dir,
        ),
      ),
    ],
  };
}

export function compareEpisodes(now, before) {
  const known = new Set(before.sentences.map((s) => wordsOf(s).join(" ")));
  // The first sentence is judged as the opening; an outro may be the same.
  const body = now.sentences.slice(1, -1);
  const again = body.filter(
    (s) =>
      wordsOf(s).length >= MIN_SENTENCE_WORDS &&
      known.has(wordsOf(s).join(" ")),
  );
  const count = (list) => list.reduce((sum, s) => sum + wordsOf(s).length, 0);
  const longEnough =
    Math.min(now.pictures.length, before.pictures.length) >= MIN_SCENES;
  return {
    opening: overlap(wordsOf(now.sentences[0]), wordsOf(before.sentences[0])),
    outline:
      Math.min(now.outline.length, before.outline.length) > 1
        ? overlap(now.outline, before.outline)
        : 0,
    order: longEnough ? sameOrder(now.pictures, before.pictures) : 0,
    text: body.length ? count(again) / count(body) : 0,
    files: overlap(now.files, before.files),
    again,
  };
}

const ADVICE = {
  opening: "same opening: find a hook built on another idea",
  outline: "same chapters: build the outline from this subject",
  order: "same pictures in the same order: change the kind of proof",
  text: "same sentences in the body: say what is new, or cut them",
  files: "same pictures or clips: show what belongs to this subject",
};

export function runCli(argv) {
  if (argv.length < 2 || argv.some((arg) => arg.startsWith("--"))) {
    console.error(USAGE);
    return 1;
  }
  try {
    const [now, ...earlier] = argv.map(readEpisode);
    let repeats = 0;
    for (const before of earlier) {
      const result = compareEpisodes(now, before);
      const figures = Object.keys(LIMITS)
        .map((key) => `${key} ${Math.round(result[key] * 100)} %`)
        .join(", ");
      console.log(`WITH   "${before.name}": ${figures}`);
      for (const [key, limit] of Object.entries(LIMITS)) {
        if (result[key] >= limit) {
          repeats += 1;
          console.log(`REPEAT ${ADVICE[key]}`);
        }
      }
      result.again.slice(0, 5).forEach((s) => console.log(`       "${s}"`));
    }
    console.log(
      repeats
        ? `${repeats} point(s) to look at. A fixed intro, outro and look are fine: the body must differ.`
        : `Nothing comes back from ${earlier.length} earlier episode(s). This compares the scripts only, not their value.`,
    );
    return 0;
  } catch (error) {
    console.error(`FAIL  ${error.message}`);
    return 1;
  }
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  process.exitCode = runCli(process.argv.slice(2));
}
