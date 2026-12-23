import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";

const BIBLE_FILE = "bible.json";
const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const ISO_DATE_LENGTH = 10;
const UTF8_BOM_PATTERN = /^\uFEFF/;
const TEXT_FIELDS = new Map([
  ["world", "WORLD"],
  ["style", "STYLE"],
  ["lightAndColor", "LIGHT & COLOR"],
  ["camera", "CAMERA"],
  ["continuity", "CONTINUITY"],
  ["exclude", "EXCLUDE"],
]);

const USAGE = `Usage:
  node production_bible.mjs prompt <folder> [--draft]   print the bible text to paste in every generation prompt
  node production_bible.mjs approve <folder>            lock bible.json and its sheet, only after the user approved them`;

const isText = (value) => typeof value === "string" && value.trim().length > 0;

function findProblems(bible) {
  const problems = ["name", "sheet", ...TEXT_FIELDS.keys()]
    .filter((field) => !isText(bible[field]))
    .map((field) => `${field} must be a non-empty string`);
  if (
    !Array.isArray(bible.characters) ||
    bible.characters.length === 0 ||
    !bible.characters.every((c) => isText(c?.name) && isText(c?.description))
  ) {
    problems.push(
      "characters must list at least one { name, description } (describe the main subject when there is no character)",
    );
  }
  if (isText(bible.sheet) && /[\\/]|^\.+$/.test(bible.sheet)) {
    problems.push("sheet must be a file name inside the bible folder");
  }
  return problems;
}

export function formatPrompt(bible) {
  return [
    ...bible.characters.map((c) => `CHARACTER ${c.name}: ${c.description}`),
    ...[...TEXT_FIELDS].map(([field, label]) => `${label}: ${bible[field]}`),
  ].join("\n");
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

function digestsOf(bible, sheetPath) {
  return {
    textSha256: sha256(formatPrompt(bible)),
    sheetSha256: sha256(readFileSync(sheetPath)),
  };
}

export function readBible(folder, { draft = false } = {}) {
  let bible;
  try {
    bible = JSON.parse(
      readFileSync(join(folder, BIBLE_FILE), "utf8").replace(
        UTF8_BOM_PATTERN,
        "",
      ),
    );
  } catch (error) {
    return {
      error: `Cannot read ${BIBLE_FILE} in ${folder}: ${error.message}`,
    };
  }
  if (!bible || typeof bible !== "object" || Array.isArray(bible)) {
    return { error: `${BIBLE_FILE} must be a JSON object` };
  }
  const problems = findProblems(bible);
  if (problems.length > 0) {
    return { error: problems.join("\n") };
  }
  const sheetPath = join(folder, bible.sheet);
  if (draft) {
    return { bible, sheetPath };
  }
  if (!existsSync(sheetPath)) {
    return { error: `sheet not found: ${sheetPath}` };
  }
  const { approval } = bible;
  if (!isText(approval?.textSha256) || !isText(approval.sheetSha256)) {
    return {
      error: "This bible is not approved yet: show the sheet to the user",
    };
  }
  const current = digestsOf(bible, sheetPath);
  const changed = [
    current.textSha256 !== approval.textSha256 && "text",
    current.sheetSha256 !== approval.sheetSha256 && "sheet",
  ].filter(Boolean);
  if (changed.length > 0) {
    return {
      error: `The ${changed.join(" and ")} changed since the approval of ${approval.date}: restore it, or get a new approval`,
    };
  }
  return { bible, sheetPath };
}

export function approveBible(
  folder,
  date = new Date().toISOString().slice(0, ISO_DATE_LENGTH),
) {
  const { bible, sheetPath, error } = readBible(folder, { draft: true });
  if (error) {
    return { error };
  }
  if (!existsSync(sheetPath)) {
    return { error: `sheet not found: ${sheetPath}` };
  }
  bible.approval = { date, ...digestsOf(bible, sheetPath) };
  writeFileSync(
    join(folder, BIBLE_FILE),
    `${JSON.stringify(bible, null, 2)}\n`,
    "utf8",
  );
  return { bible, sheetPath };
}

export function runCli(argv) {
  const [command, folder, ...flags] = argv;
  const draft = command === "prompt" && flags[0] === "--draft";
  if (
    !["prompt", "approve"].includes(command) ||
    !folder ||
    flags.length > (draft ? 1 : 0)
  ) {
    console.error(USAGE);
    return EXIT_FAILURE;
  }
  const { bible, sheetPath, error } =
    command === "approve" ? approveBible(folder) : readBible(folder, { draft });
  if (error) {
    console.error(error);
    return EXIT_FAILURE;
  }
  if (command === "approve") {
    console.log(`OK    ${bible.name} locked with ${basename(sheetPath)}`);
  } else {
    // stderr, so that stdout holds the prompt text alone.
    console.error(
      draft
        ? "DRAFT not approved: use it for the reference sheet only"
        : `SHEET ${sheetPath} (approved ${bible.approval.date})`,
    );
    console.log(formatPrompt(bible));
  }
  return EXIT_SUCCESS;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exit(runCli(process.argv.slice(2)));
}
