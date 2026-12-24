#!/usr/bin/env node
// Runs a linter that has no recursive mode on the tracked files of one type.
//
//   node scripts/lint-files.mjs <.ext> <shellcheck|powershell> [files…]
import { execFileSync, spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [extension, linter, ...given] = process.argv.slice(2);
const files = given.length
  ? given
  : execFileSync("git", ["ls-files", "-z", `*${extension}`], {
      cwd: ROOT,
      encoding: "utf8",
    })
      .split("\0")
      .filter(Boolean);
if (files.length === 0) process.exit(0);

const run = (command, parameters) =>
  spawnSync(command, parameters, { cwd: ROOT, stdio: "inherit" });

if (linter === "shellcheck") {
  const { error, status } = run("mise", [
    ...["exec", "--", "shellcheck"],
    ...files,
  ]);
  if (error) console.error(`mise did not start shellcheck: ${error.message}`);
  process.exit(status ?? 1);
}

const script = join(ROOT, "scripts", "lint-powershell.ps1");
for (const shell of ["pwsh", "powershell"]) {
  const { error, status } = run(shell, [
    ...["-NoProfile", "-NonInteractive", "-File", script],
    ...files,
  ]);
  if (error?.code === "ENOENT") continue;
  process.exit(status ?? 1);
}
// PowerShell is not required to contribute from macOS or Linux; CI has it.
if (process.env.CI) {
  console.error("PowerShell is missing: the .ps1 files were not checked.");
  process.exit(1);
}
console.log("PowerShell is not installed: the .ps1 files are checked by CI.");
