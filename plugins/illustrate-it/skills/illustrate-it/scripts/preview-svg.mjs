#!/usr/bin/env node
// Lay hand-written SVGs on the GitHub light (#ffffff) and dark (#0d1117)
// backgrounds in one page, so both themes are inspected side by side. The dark
// copy unwraps the `prefers-color-scheme: dark` block, as GitHub applies it.
// Then lints every SVG (check-illustration.mjs) and exits 1 on a problem.
// Usage: node preview-svg.mjs <file.svg>... [--out <dir>]
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { lint } from "./check-illustration.mjs";

const DARK_BLOCK =
  /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{([\s\S]*?)\n\s*\}/;

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outDir =
  outIndex >= 0
    ? args.splice(outIndex, 2)[1]
    : mkdtempSync(join(tmpdir(), "illustrate-it-"));
if (args.length === 0) {
  console.error("usage: preview-svg.mjs <file.svg>... [--out <dir>]");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const panels = args.map((path) => {
  const name = basename(path, ".svg");
  const svg = readFileSync(path, "utf8");
  copyFileSync(path, join(outDir, `${name}-light.svg`));
  writeFileSync(
    join(outDir, `${name}-dark.svg`),
    svg.replace(DARK_BLOCK, "$1"),
  );
  return name;
});

const row = (theme, background) =>
  `<div style="background:${background};padding:16px">` +
  panels
    .map(
      (name) =>
        `<img src="${name}-${theme}.svg" width="720" alt="${name} ${theme}"><br>`,
    )
    .join("") +
  "</div>";
writeFileSync(
  join(outDir, "index.html"),
  `<!doctype html><body style="margin:0">${row("light", "#ffffff")}${row("dark", "#0d1117")}</body>`,
);

console.log(`Preview: ${join(outDir, "index.html")}`);
console.log(`Serve it: python3 -m http.server --directory ${outDir} 8765`);

const problems = args.flatMap((path) => lint(path));
problems.forEach((problem) => console.error(problem));
if (problems.length > 0) process.exit(1);
