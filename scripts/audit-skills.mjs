#!/usr/bin/env node
// Fails when a shipped skill does something sensitive that nobody has reviewed:
// network, credentials, encoded text, code run from text, startup files, packages
// fetched at run time (with their known vulnerabilities).
//
//   npm run audit:skills
//
// Uses the scan of the audit-security skill. scripts/skill-behaviour.json holds
// what was reviewed, and why it is right. Read the code before adding an entry.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCAN = "plugins/security-audit/skills/audit-security/scripts/scan.mjs";
const REVIEWED = "scripts/skill-behaviour.json";
const errors = [];

// Only Trivy is needed: the other scanners have their own npm script.
const trivy = spawnSync("mise", ["which", "trivy"], {
  cwd: ROOT,
  encoding: "utf8",
});
if (trivy.status !== 0) {
  console.error("Trivy is missing: run `npm run onboard`.");
  process.exit(1);
}

const temporary = mkdtempSync(join(tmpdir(), "audit-skills-"));
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !/^path$/i.test(name)),
);
let report;
try {
  const { status, stderr } = spawnSync(
    process.execPath,
    [join(ROOT, SCAN), join(ROOT, "plugins"), "--out", join(temporary, "out")],
    { encoding: "utf8", env: { ...env, PATH: dirname(trivy.stdout.trim()) } },
  );
  if (status !== 0) throw new Error(stderr);
  report = JSON.parse(
    readFileSync(join(temporary, "out", "summary.json"), "utf8"),
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

for (const { tool, area, state, detail } of report.tools)
  if (tool === "trivy" && state !== "ran")
    errors.push(`${tool} (${area}): ${state}, ${detail}`);

// Evals and tests never ship or never run at a user's request.
const ships = (file) =>
  /^[^/]+\/skills\//.test(file) && !file.endsWith(".test.mjs");
const seen = new Map();
const record = (signal, file, lines) => {
  if (!ships(file)) return;
  const [, , skill] = file.split("/");
  const key = `${skill} | ${signal}`;
  if (!seen.has(key)) seen.set(key, new Map());
  const places = seen.get(key);
  places.set(file, [...(places.get(file) ?? []), ...lines]);
};
for (const { signal, file, lines } of report.signals)
  record(signal, file, lines);
for (const at of report.unpinned) {
  const [, file, line] = /^(.*):(\d+)$/.exec(at);
  record("package without a fixed version", file, [Number(line)]);
}
const reviewed = JSON.parse(readFileSync(join(ROOT, REVIEWED), "utf8"));

if (process.argv.includes("--list")) {
  const list = [...seen].map(([key, places]) => [
    key,
    { why: reviewed[key]?.why ?? "", files: [...places.keys()].sort() },
  ]);
  console.log(JSON.stringify(Object.fromEntries(list.sort()), null, 2));
  process.exit(0);
}
for (const [key, places] of seen)
  for (const [file, lines] of places)
    if (!reviewed[key]?.files.includes(file))
      errors.push(
        `plugins/${file}:${lines[0] ?? 1}: "${key.split(" | ")[1]}" was not reviewed`,
      );
for (const [key, { why, files }] of Object.entries(reviewed)) {
  if (!why?.trim()) errors.push(`${REVIEWED}: "${key}" has no reason`);
  for (const file of files)
    if (!seen.get(key)?.has(file))
      errors.push(`${REVIEWED}: "${key}" no longer applies to ${file}`);
}
for (const { rule, where } of report.candidates)
  if (where.startsWith("fetched at run time:"))
    errors.push(`${rule}: ${where}`);

if (errors.length) {
  console.error(
    `❌ ${errors.length} point(s) in the skills to review:\n- ${errors.join("\n- ")}\n\n` +
      `Fix the skill, or add the place and the reason to ${REVIEWED}\n` +
      "(`node scripts/audit-skills.mjs --list` prints the entries).",
  );
  process.exit(1);
}
const skills = readdirSync(join(ROOT, "plugins")).flatMap((plugin) => {
  const dir = join(ROOT, "plugins", plugin, "skills");
  return existsSync(dir) ? readdirSync(dir) : [];
});
console.log(
  `✅ ${skills.length} skills: every sensitive behaviour is reviewed, no known vulnerability in packages fetched at run time.`,
);
