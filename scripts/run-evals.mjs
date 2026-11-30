#!/usr/bin/env node
// Runs Promptfoo evals for every plugin (or the plugin names passed as args).
//
//   npm run eval                   # all plugins
//   npm run eval -- finary-coach   # one plugin
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGINS_DIR = join(ROOT, "plugins");
const PROMPTFOO_PKG = "promptfoo@0.126.0";
const requested = process.argv.slice(2);

const plugins = (
  requested.length > 0
    ? requested
    : readdirSync(PLUGINS_DIR).filter((name) =>
        existsSync(join(PLUGINS_DIR, name, "evals", "promptfooconfig.yaml")),
      )
).sort();

if (plugins.length === 0) {
  console.error("❌ No evals/promptfooconfig.yaml found.");
  process.exit(1);
}

let failed = false;
for (const plugin of plugins) {
  const config = join(PLUGINS_DIR, plugin, "evals", "promptfooconfig.yaml");
  if (!existsSync(config)) {
    console.error(`❌ Missing ${config}`);
    failed = true;
    continue;
  }
  console.log(`\n▶ Running Promptfoo evals for ${plugin}...`);
  const run = spawnSync("npx", ["--yes", PROMPTFOO_PKG, "eval", "-c", config], {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (run.status !== 0) failed = true;
}

if (failed) process.exit(1);
